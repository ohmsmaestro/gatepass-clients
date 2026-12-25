import classNames from "classnames";
import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import PageHeader from "@/components/layout/page-header";
import type { SettingsOutletContext } from "@/components/settings/settings-actions";
import AuthContext from "@/context/auth-context";
import EstateContext from "@/context/estate-context";
import { pageRoutes } from "@/routes/route-map";

/** Settings tabs, in the design's order, from the route map. */
const settingsTabs = pageRoutes.filter((pageRoute) =>
  pageRoute.path.startsWith("/settings/"),
);

/**
 * Shared Settings frame (199–206): H1, "Palm Estate · Lekki Phase 1",
 * underline tabs and the tab's page. The header's right side is a slot the
 * open tab fills with its action ("Save changes", "Invite a person").
 */
const SettingsLayout = () => {
  const { membership, canAny } = AuthContext.useContainer();
  const { profile } = EstateContext.useContainer();
  const [actionsElement, setActionsElement] = useState<HTMLDivElement | null>(
    null,
  );
  const allowedTabs = settingsTabs.filter((settingsTab) =>
    canAny(settingsTab.requiredAreas),
  );

  const ensureProfile = profile.ensure;
  useEffect(() => {
    ensureProfile();
  }, [ensureProfile]);

  const estateArea = profile.value?.area ?? membership?.locality;
  const estateName = profile.value?.name ?? membership?.name;
  const subtitle = [estateName, estateArea].filter(Boolean).join(" · ");
  const outletContext: SettingsOutletContext = { actionsElement };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        subtitle={subtitle}
        actions={
          <div ref={setActionsElement} className="flex items-center gap-2" />
        }
      />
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
                "-mb-px whitespace-nowrap border-b-2 pb-2.5 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-focus",
                isActive
                  ? "border-content font-semibold text-content"
                  : "border-transparent text-content-secondary hover:text-content",
              )
            }
          >
            {settingsTab.title}
          </NavLink>
        ))}
      </nav>
      <Outlet context={outletContext} />
    </div>
  );
};

export default SettingsLayout;
