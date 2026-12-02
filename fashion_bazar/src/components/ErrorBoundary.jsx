import { Component } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, RotateCw } from "lucide-react";

// After a new deploy, an open tab may ask for page files that no longer exist on the server.
const isChunkLoadError = (error) =>
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i.test(
    error?.message ?? "",
  );

/**
 * Catches errors thrown while rendering a page, so one broken page shows a friendly
 * message instead of a blank white screen. Error boundaries must be class components.
 * The layouts pass resetKey={pathname}: moving to another page clears the error, without
 * remounting pages that stay mounted across URL changes (e.g. switching shop categories).
 */
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  componentDidCatch(error, info) {
    // The place to report to an error tracker (e.g. Sentry) later on.
    console.error("Page crashed:", error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    const outdated = isChunkLoadError(error);
    return (
      <div role="alert" className="mx-auto flex max-w-md flex-col items-center px-5 py-24 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-danger-50">
          <AlertTriangle size={24} className="text-danger" strokeWidth={1.75} />
        </span>
        <p className="mt-4 text-lg font-semibold text-ink">
          {outdated ? "A new version of the bazar is ready" : "This page ran into a problem"}
        </p>
        <p className="mt-1 text-sm text-muted">
          {outdated
            ? "Reload to get the latest version. Your bag and wishlist are saved."
            : "Try reloading. If it keeps happening, come back in a few minutes."}
        </p>
        <div className="mt-6 flex gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors hover:bg-ink-hover"
          >
            <RotateCw size={15} />
            Reload
          </button>
          <Link
            to="/"
            className="inline-flex h-11 items-center rounded-full border border-line-strong px-6 text-sm font-semibold text-ink transition-colors hover:bg-mist"
          >
            Go home
          </Link>
        </div>
      </div>
    );
  }
}
