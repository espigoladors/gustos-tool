export default function DashboardLoading() {
  return (
    <div className="space-y-6 p-4 md:p-6">
      {/* Title skeleton */}
      <div className="h-8 w-48 animate-pulse rounded-lg bg-muted" />

      {/* Period tabs skeleton */}
      <div className="flex gap-2">
        <div className="h-10 w-40 animate-pulse rounded-lg bg-muted" />
        <div className="h-10 w-40 animate-pulse rounded-lg bg-muted" />
      </div>

      {/* KPI cards skeleton */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-xl bg-muted"
          />
        ))}
      </div>

      {/* Charts skeleton */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="h-[300px] animate-pulse rounded-xl bg-muted sm:h-[350px]" />
        <div className="h-[300px] animate-pulse rounded-xl bg-muted sm:h-[350px]" />
      </div>

      {/* Table skeleton */}
      <div className="h-48 animate-pulse rounded-xl bg-muted" />
    </div>
  );
}
