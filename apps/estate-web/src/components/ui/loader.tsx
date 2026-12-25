import classNames from "classnames";

interface SpinnerProps {
  className?: string;
}

/** The one spinner. Buttons, page loaders and overlays all import this. */
export const Spinner = ({ className }: SpinnerProps) => (
  <svg
    className={classNames("animate-spin", className)}
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <circle
      className="opacity-25"
      cx="12"
      cy="12"
      r="10"
      stroke="currentColor"
      strokeWidth="4"
    />
    <path
      className="opacity-75"
      fill="currentColor"
      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
    />
  </svg>
);

/** Centred full-area spinner, used as the Suspense fallback. */
export const CircleLoader = () => (
  <div
    role="status"
    className="flex min-h-screen w-full items-center justify-center bg-paper"
  >
    <Spinner className="h-8 w-8 text-primary-500" />
    <span className="sr-only">Loading</span>
  </div>
);

interface LoaderProps {
  message?: string;
  overlay?: boolean;
}

/** Blocking loader with a message, for verification steps. */
export const Loader = ({ message, overlay = false }: LoaderProps) => (
  <div
    role="status"
    className={classNames(
      "flex flex-col items-center justify-center gap-4",
      overlay ? "fixed inset-0 z-50 bg-scrim-search" : "w-full py-16",
    )}
  >
    <Spinner
      className={classNames(
        "h-8 w-8",
        overlay ? "text-white" : "text-primary-500",
      )}
    />
    {message ? (
      <p
        className={classNames(
          "text-md font-medium",
          overlay ? "text-white" : "text-content-secondary",
        )}
      >
        {message}
      </p>
    ) : (
      <span className="sr-only">Loading</span>
    )}
  </div>
);
