import { AlertTriangle, RotateCw } from "lucide-react";

// Shared loading / error UI for RTK Query results, so every page handles them the same way:
//   isLoading            -> <LoadingState />   (first load: nothing to show yet)
//   isError + refetch()  -> <ErrorState onRetry={refetch} />
//   isFetching           -> keep showing the old data (don't swap it for a spinner)

export function LoadingState({ label = "Loading…", rows = 3, className = "" }) {
  return (
    <div role="status" aria-live="polite" className={`mx-auto w-full max-w-6xl px-5 py-10 sm:px-6 lg:px-8 ${className}`}>
      <span className="sr-only">{label}</span>
      <div className="h-7 w-48 animate-pulse rounded-lg bg-shimmer" />
      <div className="mt-6 flex flex-col gap-4">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl bg-mist" />
        ))}
      </div>
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  message = "We couldn't load this right now. Check your connection and try again.",
  onRetry,
  retrying = false,
  className = "",
}) {
  return (
    <div role="alert" className={`mx-auto flex max-w-md flex-col items-center px-5 py-20 text-center ${className}`}>
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-danger-50">
        <AlertTriangle size={24} className="text-danger" strokeWidth={1.75} />
      </span>
      <p className="mt-4 text-lg font-semibold text-ink">{title}</p>
      <p className="mt-1 text-sm text-muted">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          disabled={retrying}
          className="mt-6 inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-ink-hover disabled:opacity-60"
        >
          <RotateCw size={15} className={retrying ? "animate-spin" : ""} />
          {retrying ? "Trying again…" : "Try again"}
        </button>
      )}
    </div>
  );
}
