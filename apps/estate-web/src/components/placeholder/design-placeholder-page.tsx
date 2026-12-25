import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import PageHeader from "@/components/layout/page-header";
import Button from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import PageNotFound from "@/components/ui/page-not-found";
import AuthContext, { IS_DESIGN_PREVIEW } from "@/context/auth-context";
import {
  type PageRoute,
  findPageRoute,
  pageRoutes,
  samplePathOf,
} from "@/routes/route-map";
import DesignScreenNote from "./design-screen-note";
import OverlayStates from "./overlay-states";
import SessionStatePreview from "./session-state-preview";

/** The page that carries the design-preview controls for session states. */
const SESSION_STATE_PREVIEW_PAGE_KEY = "overview";

interface DesignPlaceholderPageProps {
  /** Key of the page in `routes/route-map.ts`. */
  pageKey: string;
  /** The page's real header, once built; replaces the stand-in header. */
  header?: ReactNode;
  /** Built parts of the page, drawn between the header and the stand-in. */
  children?: ReactNode;
}

/** Detail pages under a list page: `/incidents` → `/incidents/:incidentId`. */
function childPagesOf(pageRoute: PageRoute): PageRoute[] {
  return pageRoutes.filter(
    (candidateRoute) =>
      candidateRoute.access === pageRoute.access &&
      candidateRoute.path.startsWith(`${pageRoute.path}/`),
  );
}

function parentPageOf(pageRoute: PageRoute): PageRoute | undefined {
  return pageRoutes.find(
    (candidateRoute) =>
      candidateRoute.access === pageRoute.access &&
      pageRoute.path.startsWith(`${candidateRoute.path}/`) &&
      !candidateRoute.path.includes(":"),
  );
}

const LINK_CLASSES =
  "font-semibold text-primary-500 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus";

/**
 * Stand-in for a page that is not built yet. It names the artboard the
 * page will implement, lists the page's overlay states (each opens from
 * its query parameter) and links to related pages, so the console can be
 * clicked through before any screen exists.
 */
const DesignPlaceholderPage = ({
  pageKey,
  header,
  children,
}: DesignPlaceholderPageProps) => {
  const pageRoute = findPageRoute(pageKey);

  if (!pageRoute) {
    return <PageNotFound />;
  }

  return pageRoute.access === "public" ? (
    <PublicPlaceholder pageRoute={pageRoute} />
  ) : (
    <ConsolePlaceholder pageRoute={pageRoute} header={header}>
      {children}
    </ConsolePlaceholder>
  );
};

interface PlaceholderProps {
  pageRoute: PageRoute;
}

interface ConsolePlaceholderProps extends PlaceholderProps {
  header?: ReactNode;
  children?: ReactNode;
}

const ConsolePlaceholder = ({
  pageRoute,
  header,
  children,
}: ConsolePlaceholderProps) => {
  const childPages = childPagesOf(pageRoute);
  const parentPage = parentPageOf(pageRoute);
  const isSettingsTab = pageRoute.path.startsWith("/settings/");

  return (
    <div className="space-y-4">
      {header ??
        (isSettingsTab ? null : (
          <PageHeader
            title={pageRoute.title}
            subtitle={pageRoute.path}
            backTo={parentPage?.path}
          />
        ))}

      {children}

      <Card>
        <DesignScreenNote
          designScreen={pageRoute.designScreen}
          notDesignedNote={pageRoute.notDesignedNote}
          component={`src/routes/${pageRoute.page}.tsx`}
        />
        <dl className="mt-4 grid grid-cols-[120px_1fr] gap-y-2 border-t border-line-soft pt-4 text-base">
          <dt className="text-content-muted">URL</dt>
          <dd className="font-figure text-content">{pageRoute.path}</dd>
          <dt className="text-content-muted">Needs area</dt>
          <dd className="text-content">
            {pageRoute.requiredAreas.length > 0
              ? pageRoute.requiredAreas.join(" or ")
              : "Every signed-in role"}
          </dd>
        </dl>
      </Card>

      {pageRoute.overlays.length > 0 ? (
        <Card isPadded={false}>
          <div className="px-5 pt-5">
            <CardHeader
              title="Overlay states of this page"
              subtitle="Drawers and modals are states of the page that owns them, not routes."
            />
          </div>
          <OverlayStates overlays={pageRoute.overlays} />
        </Card>
      ) : null}

      {IS_DESIGN_PREVIEW && pageRoute.key === SESSION_STATE_PREVIEW_PAGE_KEY ? (
        <SessionStatePreview />
      ) : null}

      {childPages.length > 0 ? (
        <Card>
          <CardHeader title="Pages opened from here" />
          <ul className="space-y-2 text-base">
            {childPages.map((childPage) => (
              <li key={childPage.key}>
                <Link
                  to={samplePathOf(childPage.path)}
                  className={LINK_CLASSES}
                >
                  {childPage.designScreen
                    ? `${childPage.designScreen.screenNumber} · ${childPage.designScreen.title}`
                    : childPage.title}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
    </div>
  );
};

const PublicPlaceholder = ({ pageRoute }: PlaceholderProps) => {
  const { login } = AuthContext.useContainer();
  const navigate = useNavigate();
  const otherPublicPages = pageRoutes.filter(
    (candidateRoute) =>
      candidateRoute.access === "public" &&
      candidateRoute.key !== pageRoute.key,
  );

  async function enterDesignPreview() {
    await login();
    navigate("/");
  }

  return (
    <div className="w-full max-w-[400px] space-y-4">
      <Card>
        <DesignScreenNote
          designScreen={pageRoute.designScreen}
          notDesignedNote={pageRoute.notDesignedNote}
          component={`src/routes/${pageRoute.page}.tsx`}
        />
        <p className="mt-3 font-figure text-sm text-content-muted">
          {pageRoute.path}
        </p>
        {IS_DESIGN_PREVIEW && pageRoute.key === "sign-in" ? (
          <Button
            variant="primary"
            dimension="lg"
            isBlock
            className="mt-4"
            onClick={enterDesignPreview}
          >
            Sign in (design preview)
          </Button>
        ) : null}
      </Card>

      <Card>
        <CardHeader title="Signed-out pages" />
        <ul className="space-y-2 text-base">
          {otherPublicPages.map((publicPage) => (
            <li key={publicPage.key}>
              <Link to={samplePathOf(publicPage.path)} className={LINK_CLASSES}>
                {publicPage.designScreen
                  ? `${publicPage.designScreen.screenNumber} · ${publicPage.designScreen.title}`
                  : publicPage.title}
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
};

export default DesignPlaceholderPage;
