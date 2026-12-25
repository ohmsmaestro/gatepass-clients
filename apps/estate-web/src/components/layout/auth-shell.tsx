import { Suspense } from "react";
import { Link, Outlet } from "react-router-dom";
import { PageLoader } from "@/components/ui/page-loader";
import BrandPane from "./brand-pane";

/**
 * Signed-out shell: the brand pane and a form pane with a centred column
 * and the legal footer. Below 1100 px the brand pane is hidden and the
 * form pane fills the width, so links from email open on a phone. The
 * legal documents open in a new tab, so a half-filled form is not lost.
 */
const AuthShell = () => (
  <div className="flex min-h-screen w-full bg-paper">
    <BrandPane />
    <div className="flex min-h-screen min-w-0 flex-1 flex-col">
      <main className="flex flex-1 items-center justify-center px-5 py-10">
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-5 pb-6 text-sm text-content-muted">
        <span>© {new Date().getFullYear()} Gatepass Technologies Ltd</span>
        <Link
          to="/legal/privacy"
          target="_blank"
          rel="noreferrer"
          className="hover:text-content"
        >
          Privacy
        </Link>
        <Link
          to="/legal/estate-terms"
          target="_blank"
          rel="noreferrer"
          className="hover:text-content"
        >
          Estate terms
        </Link>
        <Link to="/public-help" className="hover:text-content">
          Help
        </Link>
      </footer>
    </div>
  </div>
);

export default AuthShell;
