import { useState } from "react";
import {
  createBrowserRouter,
  type RouteObject,
  RouterProvider,
} from "react-router-dom";
import AuthShell from "@/components/layout/auth-shell";
import { pageRoutes } from "@/routes/route-map";
import RedirectToSignIn from "./guards/redirect-to-sign-in";
import RouteError from "./guards/route-error";
import { unauthenticatedPages } from "./unauthenticated-pages";

/**
 * Signed-out pages inside the auth shell, generated from the route map.
 * Any other URL goes to sign-in and is kept as the page to return to.
 */
function buildRoutes(): RouteObject[] {
  const publicPages = pageRoutes.filter(
    (pageRoute) => pageRoute.access === "public",
  );

  return [
    {
      path: "/",
      element: <AuthShell />,
      errorElement: <RouteError isFullPage />,
      children: [
        { index: true, element: <RedirectToSignIn /> },
        ...publicPages.flatMap((pageRoute) => {
          const Page = unauthenticatedPages[pageRoute.key];
          return Page
            ? [
                {
                  path: pageRoute.path.slice(1),
                  element: <Page />,
                  errorElement: <RouteError />,
                },
              ]
            : [];
        }),
        { path: "*", element: <RedirectToSignIn /> },
      ],
    },
  ];
}

function UnauthenticatedRouter() {
  // A new router each time the session ends, so it opens on the address
  // the session context set (sign-in, with the reason and the way back)
  // and not on the page this router last showed.
  const [router] = useState(() => createBrowserRouter(buildRoutes()));
  return <RouterProvider router={router} />;
}

export default UnauthenticatedRouter;
