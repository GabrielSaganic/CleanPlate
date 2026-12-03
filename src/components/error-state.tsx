import { AlertTriangle } from "lucide-react";
import type { ReactNode } from "react";

export function ErrorState({
  title = "Something went wrong",
  message,
  action,
}: {
  title?: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-5">
      <div className="flex items-center gap-2 text-lg font-bold text-red-800">
        <AlertTriangle className="size-6 shrink-0" aria-hidden />
        {title}
      </div>
      <p className="text-base text-red-900">{message}</p>
      {action}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  message,
  action,
}: {
  icon: ReactNode;
  title: string;
  message: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-stone-300 bg-white px-5 py-10 text-center">
      <div className="grid size-14 place-items-center rounded-full bg-emerald-50 text-emerald-700">{icon}</div>
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="max-w-md text-base text-stone-600">{message}</p>
      {action}
    </div>
  );
}
