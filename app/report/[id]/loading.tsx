export default function ReportLoading() {
  return (
    <main className="relative min-h-dvh bg-background pb-24">
      <div className="mx-auto max-w-5xl px-6 pt-8">
        <div className="h-4 w-32 animate-pulse rounded bg-surface-2" />
        <div className="mt-6 flex items-end justify-between">
          <div className="h-7 w-48 animate-pulse rounded bg-surface-2" />
          <div className="h-8 w-40 animate-pulse rounded bg-surface-2" />
        </div>
        <div className="mt-8 h-72 animate-pulse rounded-2xl border border-border bg-surface-1" />
        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_320px]">
          <div className="space-y-3">
            <div className="h-8 w-40 animate-pulse rounded bg-surface-2" />
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-xl border border-border bg-surface-1"
              />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-2xl border border-border bg-surface-1" />
        </div>
      </div>
    </main>
  );
}
