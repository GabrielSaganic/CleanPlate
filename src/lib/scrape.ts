import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import * as cheerio from "cheerio";

const FETCH_TIMEOUT_MS = 15_000;
const MAX_HTML_BYTES = 4 * 1024 * 1024;
const MAX_REDIRECTS = 5;
/** Upper bound for fallback page text sent to the LLM (recipe pages are far smaller). */
const MAX_PAGE_TEXT_CHARS = 120_000;

export class ScrapeError extends Error {
  constructor(
    message: string,
    public readonly status: number = 422,
  ) {
    super(message);
    this.name = "ScrapeError";
  }
}

export type ScrapeResult =
  | { kind: "json-ld"; content: string; sourceUrl: string }
  | { kind: "html"; content: string; sourceUrl: string };

/* -------------------------------------------------------------------------- */
/* SSRF protection                                                            */
/* -------------------------------------------------------------------------- */

function isPrivateIPv4(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function isPrivateIp(ip: string): boolean {
  if (isIP(ip) === 4) return isPrivateIPv4(ip);
  const lower = ip.toLowerCase();
  if (lower === "::" || lower === "::1") return true;
  const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  if (mapped) return isPrivateIPv4(mapped[1]);
  return (
    lower.startsWith("fc") ||
    lower.startsWith("fd") ||
    lower.startsWith("fe8") ||
    lower.startsWith("fe9") ||
    lower.startsWith("fea") ||
    lower.startsWith("feb") ||
    lower.startsWith("ff")
  );
}

async function assertPublicHttpUrl(url: URL): Promise<void> {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ScrapeError("Only http and https links are supported.", 400);
  }
  if (url.username || url.password) {
    throw new ScrapeError("Links with embedded credentials are not supported.", 400);
  }
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal")) {
    throw new ScrapeError("That address is not allowed.", 400);
  }
  let addresses: { address: string }[];
  try {
    addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
  } catch {
    throw new ScrapeError("We couldn't find that website. Check the link and try again.", 400);
  }
  if (addresses.length === 0 || addresses.some(({ address }) => isPrivateIp(address))) {
    throw new ScrapeError("That address is not allowed.", 400);
  }
}

export function normalizeUrl(input: string): URL {
  const trimmed = input.trim();
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    return new URL(withScheme);
  } catch {
    throw new ScrapeError("That doesn't look like a valid link.", 400);
  }
}

/* -------------------------------------------------------------------------- */
/* Fetching                                                                   */
/* -------------------------------------------------------------------------- */

async function readLimitedText(response: Response): Promise<string> {
  if (!response.body) return "";
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_HTML_BYTES) {
      await reader.cancel();
      throw new ScrapeError("That page is too large to read. Paste the recipe text instead.");
    }
    chunks.push(value);
  }
  const buffer = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8").decode(buffer);
}

async function fetchHtml(startUrl: URL): Promise<{ html: string; finalUrl: string }> {
  let current = startUrl;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      await assertPublicHttpUrl(current);
      const response = await fetch(current, {
        redirect: "manual",
        signal: controller.signal,
        cache: "no-store",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; CleanPlateRecipeBot/1.0; +https://vercel.app)",
          Accept: "text/html,application/xhtml+xml;q=0.9,text/plain;q=0.8,*/*;q=0.5",
          "Accept-Language": "en-US,en;q=0.9",
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) throw new ScrapeError("The website returned a broken redirect.");
        current = new URL(location, current);
        continue;
      }

      if (response.status === 401 || response.status === 403 || response.status === 429) {
        throw new ScrapeError(
          "This website blocks automatic access. Open the recipe, copy its text, and use “Paste Text” instead.",
        );
      }
      if (!response.ok) {
        throw new ScrapeError(
          `The website responded with an error (${response.status}). Check the link or paste the recipe text instead.`,
        );
      }

      const contentType = response.headers.get("content-type") ?? "";
      if (contentType && !/text\/html|application\/xhtml|text\/plain/i.test(contentType)) {
        throw new ScrapeError("That link isn't a web page. Paste a recipe page link instead.");
      }

      return { html: await readLimitedText(response), finalUrl: current.toString() };
    }
    throw new ScrapeError("The website redirected too many times.");
  } catch (error) {
    if (error instanceof ScrapeError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new ScrapeError("The website took too long to respond. Try again or paste the text.", 504);
    }
    throw new ScrapeError("We couldn't reach that website. Check the link or paste the text.", 502);
  } finally {
    clearTimeout(timer);
  }
}

/* -------------------------------------------------------------------------- */
/* JSON-LD (schema.org/Recipe) extraction                                     */
/* -------------------------------------------------------------------------- */

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasRecipeType(node: JsonObject): boolean {
  const type = node["@type"];
  if (typeof type === "string") return type.toLowerCase() === "recipe";
  if (Array.isArray(type)) return type.some((t) => typeof t === "string" && t.toLowerCase() === "recipe");
  return false;
}

function findRecipeNode(data: unknown, depth = 0): JsonObject | null {
  if (depth > 8) return null;
  if (Array.isArray(data)) {
    for (const entry of data) {
      const found = findRecipeNode(entry, depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (!isObject(data)) return null;
  if (hasRecipeType(data)) return data;
  for (const key of ["@graph", "mainEntity", "mainEntityOfPage", "itemListElement", "item"]) {
    if (key in data) {
      const found = findRecipeNode(data[key], depth + 1);
      if (found) return found;
    }
  }
  return null;
}

function cleanText(value: unknown): string {
  if (typeof value !== "string") return "";
  // Strip HTML tags and decode entities that sites leave in JSON-LD strings.
  return cheerio.load(`<div>${value}</div>`)("div").text().replace(/\s+/g, " ").trim();
}

function textList(value: unknown): string[] {
  if (typeof value === "string") return [cleanText(value)].filter(Boolean);
  if (Array.isArray(value)) return value.flatMap(textList);
  return [];
}

function flattenInstructions(value: unknown, depth = 0): string[] {
  if (depth > 5 || value == null) return [];
  if (typeof value === "string") {
    return value
      .split(/\n+/)
      .map(cleanText)
      .filter(Boolean);
  }
  if (Array.isArray(value)) return value.flatMap((v) => flattenInstructions(v, depth + 1));
  if (isObject(value)) {
    if (value.itemListElement) {
      const sectionName = cleanText(value.name);
      const steps = flattenInstructions(value.itemListElement, depth + 1);
      return sectionName ? [`[Section: ${sectionName}]`, ...steps] : steps;
    }
    const text = cleanText(value.text) || cleanText(value.name) || cleanText(value.description);
    return text ? [text] : [];
  }
  return [];
}

function extractJsonLdRecipe($: cheerio.CheerioAPI): JsonObject | null {
  const scripts = $('script[type="application/ld+json"]').toArray();
  for (const script of scripts) {
    const raw = $(script).text().trim();
    if (!raw) continue;
    try {
      const found = findRecipeNode(JSON.parse(raw));
      if (found) return found;
    } catch {
      // Some sites ship invalid JSON-LD; ignore that block and keep looking.
    }
  }
  return null;
}

function summarizeRecipeNode(node: JsonObject): { content: string; usable: boolean } {
  const summary = {
    name: cleanText(node.name),
    description: cleanText(node.description),
    recipeYield: textList(node.recipeYield).join(", "),
    prepTime: cleanText(node.prepTime),
    cookTime: cleanText(node.cookTime),
    totalTime: cleanText(node.totalTime),
    recipeIngredient: textList(node.recipeIngredient ?? node.ingredients),
    recipeInstructions: flattenInstructions(node.recipeInstructions),
  };
  return {
    content: JSON.stringify(summary, null, 2),
    usable: summary.recipeIngredient.length > 0 && summary.recipeInstructions.length > 0,
  };
}

/* -------------------------------------------------------------------------- */
/* Fallback: cleaned visible page text                                        */
/* -------------------------------------------------------------------------- */

function extractPageText($: cheerio.CheerioAPI): string {
  $(
    "script, style, noscript, iframe, svg, form, nav, footer, header, aside, " +
      "[role=navigation], [role=banner], [role=contentinfo], .comments, #comments, .advertisement, .ad",
  ).remove();

  const title = $("title").first().text().trim();
  const root =
    $('[itemtype*="schema.org/Recipe"]').first().length > 0
      ? $('[itemtype*="schema.org/Recipe"]').first()
      : $("article").first().length > 0
        ? $("article").first()
        : $("main").first().length > 0
          ? $("main").first()
          : $("body");

  // Keep line structure so lists and steps stay readable for the model.
  root.find("br").replaceWith("\n");
  root.find("li, p, h1, h2, h3, h4, h5, h6, tr, div").each((_, el) => {
    $(el).append("\n");
  });

  const text = root
    .text()
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");

  const combined = title ? `Page title: ${title}\n\n${text}` : text;
  return combined.length > MAX_PAGE_TEXT_CHARS ? combined.slice(0, MAX_PAGE_TEXT_CHARS) : combined;
}

/* -------------------------------------------------------------------------- */
/* Public entry point                                                         */
/* -------------------------------------------------------------------------- */

export async function scrapeRecipeUrl(rawUrl: string): Promise<ScrapeResult> {
  const url = normalizeUrl(rawUrl);
  const { html, finalUrl } = await fetchHtml(url);
  const $ = cheerio.load(html);

  const node = extractJsonLdRecipe($);
  if (node) {
    const { content, usable } = summarizeRecipeNode(node);
    if (usable) return { kind: "json-ld", content, sourceUrl: finalUrl };
  }

  const text = extractPageText($);
  if (text.length < 80) {
    throw new ScrapeError(
      "We couldn't find any recipe text on that page. Copy the recipe and use “Paste Text” instead.",
    );
  }
  return { kind: "html", content: text, sourceUrl: finalUrl };
}
