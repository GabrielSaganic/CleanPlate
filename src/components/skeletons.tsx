function Bar({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-lg bg-stone-200 ${className}`} />;
}

export function RecipeCardSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-stone-200 bg-white p-5" aria-hidden>
      <Bar className="h-6 w-3/4" />
      <Bar className="h-4 w-full" />
      <Bar className="h-4 w-2/3" />
      <div className="mt-2 flex gap-2">
        <Bar className="h-8 w-20" />
        <Bar className="h-8 w-24" />
      </div>
    </div>
  );
}

export function RecipeGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2" role="status" aria-label="Loading recipes">
      {Array.from({ length: count }, (_, i) => (
        <RecipeCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function RecipeDetailSkeleton() {
  return (
    <div className="flex flex-col gap-4" role="status" aria-label="Loading recipe">
      <Bar className="h-9 w-4/5" />
      <Bar className="h-5 w-full" />
      <Bar className="h-5 w-2/3" />
      <div className="flex gap-2">
        <Bar className="h-10 w-24" />
        <Bar className="h-10 w-24" />
        <Bar className="h-10 w-28" />
      </div>
      <Bar className="h-14 w-full" />
      {Array.from({ length: 6 }, (_, i) => (
        <Bar key={i} className="h-14 w-full" />
      ))}
    </div>
  );
}
