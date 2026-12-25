import { lazy, useMemo } from "react";
import {
  createBrowserRouter,
  Navigate,
  type RouteObject,
  RouterProvider,
} from "react-router-dom";
import AuthShell from "@/components/layout/auth-shell";
import type { RouteHandle } from "@/components/layout/breadcrumb";
import Root from "@/components/layout/root";
import AuthContext from "@/context/auth-context";
import NotFound from "@/routes/not-found";
import { type PageRoute, findPageRoute, pageRoutes } from "@/routes/route-map";
import SettingsLayout from "@/routes/settings/layout";
import { EMAILED_LINK_PATHS } from "@/utils/functions/navigation";
import { OVERVIEW_PATH } from "@/utils/functions/setup";
import { authenticatedPages } from "./authenticated-pages";
import EmailedLinkSignOut from "./guards/emailed-link-sign-out";
import RequireAreas from "./guards/require-areas";
import RouteError from "./guards/route-error";
import SetupRedirect from "./guards/setup-redirect";
import { unauthenticatedPages } from "./unauthenticated-pages";

const SETTINGS_PREFIX = "/settings/";

/**
 * `/dev/tokens`, the token sheet for Design review (EST-002). Development
 * builds only: a production build contains neither the route nor the page.
 */
const DevTokensPage = import.meta.env.DEV
  ? lazy(() => import("@/routes/dev/tokens"))
  : null;

/** Signed-out pages a signed-in user is sent past, to the overview. */
const SIGNED_OUT_ONLY_PAGE_KEYS = [
  "sign-in",
  "confirm-device",
  "forgot-password",
  "forgot-password-sent",
  "password-changed",
  "register",
  "register-received",
];

function routeHandleFor(pageRoute: PageRoute): RouteHandle {
  return {
    title: pageRoute.title,
    crumbs: pageRoute.group
      ? [pageRoute.group, pageRoute.title]
      : [pageRoute.title],
  };
}

function routeObjectFor(pageRoute: PageRoute, path: string): RouteObject {
  const Page = authenticatedPages[pageRoute.key];
  return {
    path,
    handle: routeHandleFor(pageRoute),
    errorElement: <RouteError />,
    element: Page ? (
      <RequireAreas areas={pageRoute.requiredAreas}>
        <Page />
      </RequireAreas>
    ) : (
      <NotFound />
    ),
  };
}

/**
 * Every signed-in page is a child of `Root`. The children are generated
 * from the route map; overlay states are query parameters of their page,
 * so they add no routes. Three kinds of signed-out address are also
 * answered here: an emailed link signs the current session out and then
 * opens, a legal document opens as it does signed out, and the rest lead
 * into the console.
 */
function buildRoutes(): RouteObject[] {
  const signedInPages = pageRoutes.filter(
    (pageRoute) => pageRoute.access === "signed-in",
  );
  const settingsPages = signedInPages.filter((pageRoute) =>
    pageRoute.path.startsWith(SETTINGS_PREFIX),
  );
  const otherPages = signedInPages.filter(
    (pageRoute) => !pageRoute.path.startsWith(SETTINGS_PREFIX),
  );
  const signedOutOnlyPaths = pageRoutes
    .filter(
      (pageRoute) =>
        pageRoute.access === "public" &&
        SIGNED_OUT_ONLY_PAGE_KEYS.includes(pageRoute.key),
    )
    .map((pageRoute) => pageRoute.path);

  const legalPath = findPageRoute("legal")?.path;
  const LegalPage = unauthenticatedPages.legal;
  const publicHelpPath = findPageRoute("public-help")?.path;

  return [
    {
      path: "/",
      element: <Root />,
      errorElement: <RouteError isFullPage />,
      children: [
        // After sign-in: the set-up page or the overview (EST-038).
        { index: true, element: <SetupRedirect /> },
        ...otherPages.map((pageRoute) =>
          routeObjectFor(pageRoute, pageRoute.path.slice(1)),
        ),
        {
          path: "settings",
          element: <SettingsLayout />,
          children: [
            {
              index: true,
              element: <Navigate to="/settings/estate" replace />,
            },
            ...settingsPages.map((pageRoute) =>
              routeObjectFor(
                pageRoute,
                pageRoute.path.slice(SETTINGS_PREFIX.length),
              ),
            ),
          ],
        },
        // Signed-in users skip the sign-in, password and registration
        // pages, and get the console's own Help page.
        ...signedOutOnlyPaths.map((signedOutPath) => ({
          path: signedOutPath.slice(1),
          element: <Navigate to={OVERVIEW_PATH} replace />,
        })),
        ...(publicHelpPath
          ? [
              {
                path: publicHelpPath.slice(1),
                element: <Navigate to="/help" replace />,
              },
            ]
          : []),
        ...(DevTokensPage
          ? [
              {
                path: "dev/tokens",
                element: <DevTokensPage />,
                errorElement: <RouteError />,
              },
            ]
          : []),
        // An address the console does not know leads to the overview
        // (EST-006, ARCHITECTURE section 5).
        { path: "*", element: <Navigate to={OVERVIEW_PATH} replace /> },
      ],
    },
    ...EMAILED_LINK_PATHS.map((emailedLinkPath) => ({
      path: emailedLinkPath,
      element: <EmailedLinkSignOut />,
      errorElement: <RouteError isFullPage />,
    })),
    ...(legalPath && LegalPage
      ? [
          {
            path: legalPath,
            element: <AuthShell />,
            errorElement: <RouteError isFullPage />,
            children: [
              {
                index: true,
                element: <LegalPage />,
                errorElement: <RouteError />,
              },
            ],
          },
        ]
      : []),
  ];
}

function AuthenticatedRouter() {
  const { membership } = AuthContext.useContainer();
  // A new router per estate, so switching estate starts from a clean history.
  const router = useMemo(
    () => createBrowserRouter(buildRoutes()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [membership?.estateId],
  );
  return <RouterProvider router={router} />;
}

export default AuthenticatedRouter;
