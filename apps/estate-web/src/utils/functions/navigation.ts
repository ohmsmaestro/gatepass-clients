import { matchPath } from "react-router-dom";
import { pageRoutes } from "@/routes/route-map";

export const SIGN_IN_PATH = "/sign-in";
export const DEFAULT_LANDING_PATH = "/";

/** First path segment of every signed-out page: `sign-in`, `register`, … */
const PUBLIC_PATH_SEGMENTS = new Set(
  pageRoutes
    .filter((pageRoute) => pageRoute.access === "public")
    .map((pageRoute) => pageRoute.path.split("/")[1]),
);

/** Pages opened from an emailed link: set a password, choose a new one. */
const EMAILED_LINK_PAGE_KEYS = ["welcome", "reset-password"];

/** Route paths of the emailed links: `/welcome/:token`, `/reset-password/:token`. */
export const EMAILED_LINK_PATHS = pageRoutes
  .filter((pageRoute) => EMAILED_LINK_PAGE_KEYS.includes(pageRoute.key))
  .map((pageRoute) => pageRoute.path);

/** Signed-out pages with a fixed address, such as `/reset-password/done`. */
const FIXED_PUBLIC_PATHS = new Set(
  pageRoutes
    .filter(
      (pageRoute) =>
        pageRoute.access === "public" && !pageRoute.path.includes(":"),
    )
    .map((pageRoute) => pageRoute.path),
);

/** True for the address of an emailed link, whatever its token. */
export function isEmailedLinkPath(pathname: string): boolean {
  return (
    !FIXED_PUBLIC_PATHS.has(pathname) &&
    EMAILED_LINK_PATHS.some(
      (emailedLinkPath) => matchPath(emailedLinkPath, pathname) !== null,
    )
  );
}

/**
 * The page to open after sign-in. A `next` value is honoured only when it
 * is a same-origin console path: it must be an absolute path, never
 * another origin (`//host`, `/\host`) and never a signed-out page.
 */
export function landingPathFrom(nextPath: string | null | undefined): string {
  if (
    !nextPath ||
    !nextPath.startsWith("/") ||
    nextPath.startsWith("//") ||
    nextPath.includes("\\")
  ) {
    return DEFAULT_LANDING_PATH;
  }
  const firstSegment = nextPath.split(/[/?#]/)[1] ?? "";
  return PUBLIC_PATH_SEGMENTS.has(firstSegment)
    ? DEFAULT_LANDING_PATH
    : nextPath;
}

/** Sign-in URL that returns the user to the page they were on. */
export function signInPathFor(currentPath: string, reason?: "expired"): string {
  const searchParameters = new URLSearchParams();
  if (reason) {
    searchParameters.set("reason", reason);
  }
  if (landingPathFrom(currentPath) !== DEFAULT_LANDING_PATH) {
    searchParameters.set("next", currentPath);
  }
  const queryString = searchParameters.toString();
  return queryString ? `${SIGN_IN_PATH}?${queryString}` : SIGN_IN_PATH;
}
