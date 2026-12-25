import { Suspense, useCallback, useState } from "react";
import { Outlet } from "react-router-dom";
import GlobalSearch from "@/components/shell/global-search";
import NotificationsPanel from "@/components/shell/notifications-panel";
import SessionExpiredDialog from "@/components/shell/session-expired-dialog";
import SignOutDialog from "@/components/shell/sign-out-dialog";
import { PageLoader } from "@/components/ui/page-loader";
import Header from "./header";
import MobileNavigation from "./mobile-navigation";
import NavList from "./nav-list";
import Sidebar from "./sidebar";

/**
 * Signed-in shell: 240 px sidebar, 52 px top bar and the scrolling
 * content area (22 px top, 28 px sides, 40 px bottom). The shell is one
 * viewport high; only the content scrolls. The global panels
 * (`?panel=notifications | search | sign-out`) and the session-expiry
 * warning render above every page.
 */
const Root = () => {
  const [isMobileNavigationOpen, setIsMobileNavigationOpen] = useState(false);
  const closeMobileNavigation = useCallback(
    () => setIsMobileNavigationOpen(false),
    [],
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-paper">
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
        <main className="min-h-0 flex-1 overflow-y-auto">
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
  );
};

export default Root;
