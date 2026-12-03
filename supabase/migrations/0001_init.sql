-- =============================================================================
-- CleanPlate: initial schema
-- Run this whole script once in the Supabase Dashboard -> SQL Editor.
-- It is idempotent: running it again will not duplicate objects.
-- =============================================================================

create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Table: recipes
-- -----------------------------------------------------------------------------
create table if not exists public.recipes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid()
                  references auth.users (id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 200),
  description   text not null default '' check (char_length(description) <= 2000),
  prep_time     text not null default '' check (char_length(prep_time) <= 50),
  cook_time     text not null default '' check (char_length(cook_time) <= 50),
  servings      integer check (servings is null or servings between 1 and 500),
  -- Array of { id, amount, unit, item, category, notes, in_pantry }
  ingredients   jsonb not null default '[]'::jsonb
                  check (jsonb_typeof(ingredients) = 'array'),
  -- Ordered array of step strings
  instructions  jsonb not null default '[]'::jsonb
                  check (jsonb_typeof(instructions) = 'array'),
  source_url    text not null default '' check (char_length(source_url) <= 2048),
  is_public     boolean not null default false,
  -- Display name of the owner, copied at save time so the public feed never
  -- needs to read auth.users.
  author_name   text not null default '' check (char_length(author_name) <= 120),
  -- Set when a recipe was saved from someone else's public recipe.
  forked_from   uuid references public.recipes (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.recipes is
  'User recipes. Private by default; is_public = true exposes them on /explore.';

create index if not exists recipes_user_id_updated_at_idx
  on public.recipes (user_id, updated_at desc);

create index if not exists recipes_public_created_at_idx
  on public.recipes (created_at desc)
  where is_public = true;

-- -----------------------------------------------------------------------------
-- updated_at trigger
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists recipes_set_updated_at on public.recipes;
create trigger recipes_set_updated_at
  before update on public.recipes
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Ownership guard: user_id can never be changed after insert.
-- -----------------------------------------------------------------------------
create or replace function public.prevent_owner_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id <> old.user_id then
    raise exception 'user_id cannot be changed';
  end if;
  return new;
end;
$$;

drop trigger if exists recipes_prevent_owner_change on public.recipes;
create trigger recipes_prevent_owner_change
  before update on public.recipes
  for each row execute function public.prevent_owner_change();

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
alter table public.recipes enable row level security;

-- Anonymous visitors only ever read. Writes require a signed-in user.
revoke insert, update, delete on public.recipes from anon;
grant select on public.recipes to anon;
grant select, insert, update, delete on public.recipes to authenticated;

drop policy if exists "Public recipes are readable by everyone" on public.recipes;
create policy "Public recipes are readable by everyone"
  on public.recipes
  for select
  to anon, authenticated
  using (is_public = true);

drop policy if exists "Owners can read their own recipes" on public.recipes;
create policy "Owners can read their own recipes"
  on public.recipes
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Owners can insert their own recipes" on public.recipes;
create policy "Owners can insert their own recipes"
  on public.recipes
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Owners can update their own recipes" on public.recipes;
create policy "Owners can update their own recipes"
  on public.recipes
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Owners can delete their own recipes" on public.recipes;
create policy "Owners can delete their own recipes"
  on public.recipes
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
