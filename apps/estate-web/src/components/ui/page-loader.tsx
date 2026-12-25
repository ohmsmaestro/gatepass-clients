import classNames from "classnames";
import { Spinner } from "./loader";

interface PageLoaderProps {
  /** Draws the loader inside a bordered card, for a list region. */
  isOutlined?: boolean;
}

/** Shown in the page or list region while a `useFetcher` is loading. */
export const PageLoader = ({ isOutlined = false }: PageLoaderProps) => (
  <div
    role="status"
    className={classNames(
      "flex w-full items-center justify-center py-16",
      isOutlined && "rounded-lg border border-line bg-white",
    )}
  >
    <Spinner className="h-8 w-8 text-primary-500" />
    <span className="sr-only">Loading</span>
  </div>
);
