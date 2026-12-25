import classNames from "classnames";
import { NavLink, Outlet } from "react-router-dom";
import PageHeader from "@/components/layout/page-header";
import AuthContext from "@/context/auth-context";
import { pageRoutes } from "@/routes/route-map";

/** Settings tabs, in the design's order, from the route map. */
const settingsTabs = pageRoutes.filter((pageRoute) =>
  pageRoute.path.startsWith("/settings/"),
);

/** Shared Settings frame: H1, estate subtitle, underline tabs and the tab's page. */
const SettingsLayout = () => {
  const { membership, canAny } = AuthContext.useContainer();
  const allowedTabs = settingsTabs.filter((settingsTab) =>
    canAny(settingsTab.requiredAreas),
  );

  return (
    <div className="space-y-5">
      <PageHeader title="Settings" subtitle={membership?.name} />
      <nav
        aria-label="Settings sections"
        className="flex gap-6 border-b border-line"
      >
        {allowedTabs.map((settingsTab) => (
          <NavLink
            key={settingsTab.key}
            to={settingsTab.path}
            className={({ isActive }) =>
              classNames(
                "-mb-px border-b-2 pb-2.5 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                isActive
                  ? "border-primary-500 font-semibold text-content"
                  : "border-transparent text-content-secondary hover:text-content",
              )
            }
          >
            {settingsTab.title}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  );
};

export default SettingsLayout;
