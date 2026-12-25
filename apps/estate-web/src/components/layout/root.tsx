import { Suspense, useCallback, useRef, useState } from "react";
import { Outlet } from "react-router-dom";
import GlobalSearch from "@/components/shell/global-search";
import NotificationsPanel from "@/components/shell/notifications-panel";
import SessionExpiredDialog from "@/components/shell/session-expired-dialog";
import SignOutDialog from "@/components/shell/sign-out-dialog";
import { PageLoader } from "@/components/ui/page-loader";
import Header from "./header";
import MinWidthNotice from "./min-width-notice";
import MobileNavigation from "./mobile-navigation";
import NavList from "./nav-list";
import OfflineBanner from "./offline-banner";
import Sidebar from "./sidebar";

/**
 * Signed-in shell: 240 px sidebar, 52 px top bar and the scrolling
 * content area (22 px top, 28 px sides, 40 px bottom). The shell is one
 * viewport high; only the content scrolls. "Skip to content" is the first
 * thing Tab reaches; the offline strip sits under the top bar; below
 * 1024 px the shell gives way to the small-screen notice. The global panels
 * (`?panel=notifications | search | sign-out`) and the session-expiry
 * warning render above every page.
 */
const Root = () => {
  const [isMobileNavigationOpen, setIsMobileNavigationOpen] = useState(false);
  const closeMobileNavigation = useCallback(
    () => setIsMobileNavigationOpen(false),
    [],
  );

  const mainReference = useRef<HTMLElement>(null);

  return (
    <>
      <MinWidthNotice />
      <div className="hidden h-screen w-full overflow-hidden bg-paper lg:flex">
        <a
          href="#main-content"
          onClick={(event) => {
            // Moves focus without putting a fragment in the address bar.
            event.preventDefault();
            mainReference.current?.focus();
          }}
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded focus:bg-ink focus:px-3 focus:py-2 focus:text-base focus:font-semibold focus:text-white focus:outline-none focus:ring-2 focus:ring-focus focus:ring-offset-2"
        >
          Skip to content
        </a>
        <Sidebar />
        <MobileNavigation
          isOpen={isMobileNavigationOpen}
          onClose={closeMobileNavigation}
        />
        <div className="flex min-w-0 flex-1 flex-col">
          <Header
            onOpenMobileNavigation={() => setIsMobileNavigationOpen(true)}
          />
          <NavList />
          <OfflineBanner />
          <main
            id="main-content"
            ref={mainReference}
            tabIndex={-1}
            className="min-h-0 flex-1 overflow-y-auto focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
          >
            <div className="mx-auto w-full max-w-[1400px] px-4 pb-10 pt-[22px] lg:px-7">
              <Suspense fallback={<PageLoader />}>
                <Outlet />
              </Suspense>
            </div>
          </main>
        </div>
        <NotificationsPanel />
        <GlobalSearch />
        <SignOutDialog />
        <SessionExpiredDialog />
      </div>
    </>
  );
};

export default Root;
