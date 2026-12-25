import classNames from "classnames";
import { isChunkLoadError } from "@/utils/functions/chunk-load";
import Button from "./button";

interface PageErrorProps {
  /** What was thrown while the page was loading or drawing. */
  error: unknown;
  /** Fills the window, for a failure outside the console shell. */
  isFullPage?: boolean;
}

/**
 * Shown in place of a page that failed. A page file that could not be
 * loaded means a new release replaced the files this tab was opened with,
 * so the user is asked to reload; nothing reloads on its own, which would
 * drop whatever is open.
 */
const PageError = ({ error, isFullPage = false }: PageErrorProps) => {
  const isNewVersion = isChunkLoadError(error);

  return (
    <div
      role="alert"
      className={classNames(
        "flex w-full flex-col items-center justify-center gap-2 p-8 text-center",
        isFullPage ? "min-h-screen bg-paper" : "h-full min-h-[60vh]",
      )}
    >
      <h1 className="text-title text-content">
        {isNewVersion
          ? "A new version is available."
          : "Something went wrong on this page."}
      </h1>
      <p className="max-w-sm text-base text-content-secondary">
        {isNewVersion
          ? "Reload to carry on with the latest version of the console."
          : "Reload the page to try again."}
      </p>
      <Button
        variant="primary"
        dimension="md"
        className="mt-3"
        onClick={() => window.location.reload()}
      >
        Reload
      </Button>
    </div>
  );
};

export default PageError;
