import classNames from "classnames";
import { Link, useLocation } from "react-router-dom";
import LogoMark from "@/assets/icons/logo-mark";
import { useNavigationLinks } from "@/components/hooks/use-navigation-links";
import { useOverlay } from "@/components/hooks/use-overlay";
import { CountBadge } from "@/components/ui/count-badge";
import { LogoutMenu } from "@/components/ui/logout-menu";
import AuthContext from "@/context/auth-context";
import LiveCountsContext from "@/context/live-counts-context";
import { roleLabel } from "@/utils/functions/status";
import EstateSwitcher from "./estate-switcher";
import RailTooltip from "@/components/ui/rail-tooltip";
import {
  type NavigationLink,
  groupNavigationLinks,
  isNavigationLinkActive,
} from "./navigation-links";

interface SidebarNavLinkProps {
  navigationLink: NavigationLink;
  /** The link is an icon with a tooltip between 1024 and 1279 px. */
  collapsesToRail: boolean;
}

const SidebarNavLink = ({
  navigationLink,
  collapsesToRail,
}: SidebarNavLinkProps) => {
  const location = useLocation();
  const liveCounts = LiveCountsContext.useContainer();
  const isActive = isNavigationLinkActive(navigationLink, location.pathname);
  const LinkIcon = navigationLink.icon;

  const linkElement = (
    <Link
      to={navigationLink.href}
      aria-current={isActive ? "page" : undefined}
      className={classNames(
        "flex h-navrow items-center rounded text-base transition ease-gp duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus",
        collapsesToRail
          ? "relative justify-center xl:justify-start xl:gap-2.5 xl:px-2.5"
          : "gap-2.5 px-2.5",
        isActive
          ? "bg-paper-active font-semibold text-content"
          : "text-content-nav hover:bg-line-soft",
      )}
    >
      <LinkIcon
        className={classNames(
          "h-4 w-4 shrink-0",
          isActive ? "text-primary-500" : "text-content-secondary",
        )}
        aria-hidden="true"
      />
      <span
        className={
          collapsesToRail
            ? "sr-only xl:not-sr-only xl:min-w-0 xl:flex-1 xl:truncate"
            : "min-w-0 flex-1 truncate"
        }
      >
        {navigationLink.name}
      </span>
      {navigationLink.badge ? (
        <span
          className={classNames(
            "inline-flex",
            collapsesToRail && "absolute -right-1 -top-1 xl:static",
          )}
        >
          <CountBadge
            count={liveCounts[navigationLink.badge.count]}
            variant={navigationLink.badge.variant}
            label={navigationLink.badge.label}
          />
        </span>
      ) : null}
    </Link>
  );

  return (
    <li>
      {collapsesToRail ? (
        <RailTooltip text={navigationLink.name} className="block">
          {linkElement}
        </RailTooltip>
      ) : (
        linkElement
      )}
    </li>
  );
};

interface SidebarContentProps {
  /** Icon rail between 1024 and 1279 px (EST-014). */
  collapsesToRail?: boolean;
}

/**
 * Everything inside the sidebar: brand row, estate card, grouped links,
 * bottom links and the user row. Rendered by the desktop sidebar and by
 * the mobile drawer. With `collapsesToRail` (the desktop sidebar) the
 * content is the 56 px icon rail between 1024 and 1279 px: icons only,
 * each with a tooltip; labels stay in the page for screen readers.
 */
const SidebarContent = ({ collapsesToRail = false }: SidebarContentProps) => {
  const { user, membership } = AuthContext.useContainer();
  const signOutPanel = useOverlay("panel");
  const allowedLinks = useNavigationLinks();

  const groupedLinks = groupNavigationLinks(
    allowedLinks.filter((navigationLink) => navigationLink.group !== null),
  );
  const bottomLinks = allowedLinks.filter(
    (navigationLink) => navigationLink.group === null,
  );
  const fullName = user ? `${user.firstName} ${user.lastName}` : "";

  return (
    <div className="flex h-full flex-col">
      <div
        className={classNames(
          "flex items-center gap-2 pb-3 pt-4",
          collapsesToRail ? "justify-center xl:justify-start xl:px-4" : "px-4",
        )}
      >
        <span className="inline-flex h-[26px] w-[26px] items-center justify-center rounded bg-primary-500 text-lime">
          <LogoMark className="h-4 w-4" />
        </span>
        <span
          className={classNames(
            "text-[15px] font-semibold text-content",
            collapsesToRail && "sr-only xl:not-sr-only",
          )}
        >
          Gatepass
        </span>
      </div>

      <div className={collapsesToRail ? "px-2 xl:px-3" : "px-3"}>
        <EstateSwitcher collapsesToRail={collapsesToRail} />
      </div>

      <nav
        aria-label="Main"
        className={classNames(
          "mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto",
          collapsesToRail ? "px-2 xl:px-3" : "px-3",
        )}
      >
        {groupedLinks.map((navigationGroup, groupIndex) => (
          <div key={navigationGroup.label} className="mb-3">
            {collapsesToRail && groupIndex > 0 ? (
              // The rail has no room for group labels: a hairline parts the groups.
              <div
                className="mx-1 mb-3 border-t border-line xl:hidden"
                aria-hidden="true"
              />
            ) : null}
            <p
              className={classNames(
                "text-tiny text-content-muted",
                collapsesToRail
                  ? "sr-only xl:not-sr-only xl:px-2.5 xl:pb-1"
                  : "px-2.5 pb-1",
              )}
            >
              {navigationGroup.label}
            </p>
            <ul className="space-y-0.5">
              {navigationGroup.links.map((navigationLink) => (
                <SidebarNavLink
                  key={navigationLink.href}
                  navigationLink={navigationLink}
                  collapsesToRail={collapsesToRail}
                />
              ))}
            </ul>
          </div>
        ))}
        <ul className="mt-auto space-y-0.5 pb-3">
          {bottomLinks.map((navigationLink) => (
            <SidebarNavLink
              key={navigationLink.href}
              navigationLink={navigationLink}
              collapsesToRail={collapsesToRail}
            />
          ))}
        </ul>
      </nav>

      <LogoutMenu
        fullName={fullName}
        roleName={membership ? roleLabel(membership.role) : ""}
        onLogout={() => signOutPanel.open("sign-out")}
        collapsesToRail={collapsesToRail}
      />
    </div>
  );
};

export default SidebarContent;
