// Shown by <Suspense> while a lazily loaded page's code is downloading.
// It fills only the page area: the navbar and footer around it stay on screen.
export default function PageLoader() {
  return (
    <div role="status" aria-live="polite" className="mx-auto w-full max-w-7xl px-5 py-10 sm:px-6 lg:px-8">
      <span className="sr-only">Loading page…</span>
      <div className="h-8 w-56 animate-pulse rounded-lg bg-shimmer" />
      <div className="mt-3 h-4 w-80 max-w-full animate-pulse rounded bg-mist" />
      <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="aspect-2/3 animate-pulse rounded-sm bg-shimmer" />
        ))}
      </div>
    </div>
  );
}
