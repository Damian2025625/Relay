// Shared skeleton primitives for loading states across the app.
// One consistent pattern: every full-page / section loading state uses these
// instead of spinners. Button-level spinners (Loader2) stay — those indicate
// an action in progress, not content loading.

export function Skeleton({ className = "", style }) {
  return (
    <div
      aria-hidden
      style={style}
      className={`animate-pulse rounded-lg bg-surface ${className}`}
    />
  );
}

/** Full-page centered skeleton — replaces the old h-6 w-6 spinner. */
export function SkeletonPage({ children }) {
  return (
    <div className="flex h-full min-h-[60vh] flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-3xl space-y-4">{children}</div>
    </div>
  );
}

/** Settings-form skeleton: a few stacked rounded cards. */
export function SkeletonForm() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-24 w-full rounded-2xl" />
      <Skeleton className="h-40 w-full rounded-2xl" />
      <Skeleton className="h-24 w-full rounded-2xl" />
    </div>
  );
}

/** Project-cards grid skeleton. */
export function SkeletonCards({ count = 8 }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="overflow-hidden rounded-xl border border-line bg-card"
        >
          <div className="flex">
            <div className="w-1.5 shrink-0 bg-surface" />
            <div className="flex-1 p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Kanban board skeleton: N columns of task-card placeholders. */
export function SkeletonBoard({ columns = 4 }) {
  return (
    <div className="flex h-full gap-4 overflow-hidden p-4 sm:p-6">
      {Array.from({ length: columns }).map((_, i) => (
        <div key={i} className="flex h-full w-[300px] shrink-0 flex-col">
          <div className="mb-3 flex items-center gap-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-6 rounded-full" />
          </div>
          <div className="flex-1 space-y-3 rounded-xl bg-surface p-3">
            {Array.from({ length: 4 }).map((_, j) => (
              <div key={j} className="rounded-lg border border-line bg-card p-3">
                <Skeleton className="h-3.5 w-4/5" />
                <div className="mt-2.5 flex items-center gap-2">
                  <Skeleton className="h-4 w-4 rounded-full" />
                  <Skeleton className="h-3 w-12" />
                  <Skeleton className="ml-auto h-4 w-10 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** List-row skeleton — used by notes, teams, inbox, etc. */
export function SkeletonList({ rows = 6 }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 rounded-xl border border-line bg-card p-4"
        >
          <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/3" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-7 w-16 shrink-0 rounded-full" />
        </div>
      ))}
    </div>
  );
}

/** Note-editor skeleton: header bar + body placeholder. */
export function SkeletonEditor() {
  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 border-b border-line px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-3 w-32" />
          </div>
        </div>
      </div>
      <div className="flex-1 space-y-3 p-4 sm:p-6">
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="mt-6 h-4 w-2/3" />
        <Skeleton className="h-4 w-full" />
      </div>
    </div>
  );
}

/** Dashboard shell skeleton — shown while the initial auth/workspace load runs. */
export function SkeletonShell() {
  return (
    <div className="flex h-screen h-[100dvh] overflow-hidden bg-card">
      {/* Sidebar */}
      <aside className="hidden w-[240px] shrink-0 border-r border-line bg-card p-4 md:block">
        <Skeleton className="mb-6 h-6 w-24" />
        <div className="space-y-1.5">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-full rounded-lg" />
          ))}
        </div>
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Topbar */}
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line px-4">
          <Skeleton className="h-8 w-8 rounded-lg" />
          <Skeleton className="h-4 w-32" />
          <div className="ml-auto flex items-center gap-2">
            <Skeleton className="h-8 w-40 rounded-lg" />
            <Skeleton className="h-8 w-8 rounded-full" />
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-hidden p-4">
          <SkeletonBoard columns={4} />
        </main>
      </div>
    </div>
  );
}