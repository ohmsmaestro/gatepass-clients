import { ChevronUpDownIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import { Link, useLocation } from "react-router-dom";
import LogoMark from "@/assets/icons/logo-mark";
import { useNavigationLinks } from "@/components/hooks/use-navigation-links";
import { useOverlay } from "@/components/hooks/use-overlay";
import { Avatar } from "@/components/ui/avatar";
import { CountBadge } from "@/components/ui/count-badge";
import { LogoutMenu } from "@/components/ui/logout-menu";
import AuthContext from "@/context/auth-context";
import LiveCountsContext from "@/context/live-counts-context";
import { roleLabel } from "@/utils/functions/status";
import {
  type NavigationLink,
  groupNavigationLinks,
  isNavigationLinkActive,
} from "./navigation-links";

interface SidebarNavLinkProps {
  navigationLink: NavigationLink;
}

const SidebarNavLink = ({ navigationLink }: SidebarNavLinkProps) => {
  const location = useLocation();
  const liveCounts = LiveCountsContext.useContainer();
  const isActive = isNavigationLinkActive(navigationLink, location.pathname);
  const LinkIcon = navigationLink.icon;

  return (
    <li>
      <Link
        to={navigationLink.href}
        aria-current={isActive ? "page" : undefined}
        className={classNames(
          "flex h-navrow items-center gap-2.5 rounded px-2.5 text-base transition ease-gp duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus",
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
        <span className="min-w-0 flex-1 truncate">{navigationLink.name}</span>
        {navigationLink.badge ? (
          <CountBadge
            count={liveCounts[navigationLink.badge.count]}
            variant={navigationLink.badge.variant}
            label={navigationLink.badge.label}
          />
        ) : null}
      </Link>
    </li>
  );
};

/**
 * Everything inside the sidebar: brand row, estate card, grouped links,
 * bottom links and the user row. Rendered by the desktop sidebar and by
 * the mobile drawer.
 */
const SidebarContent = () => {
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
  const estateName = membership?.name ?? "";

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-4 pb-3 pt-4">
        <span className="inline-flex h-[26px] w-[26px] items-center justify-center rounded bg-primary-500 text-lime">
          <LogoMark className="h-4 w-4" />
        </span>
        <span className="text-[15px] font-semibold text-content">Gatepass</span>
      </div>

      <div className="px-3">
        <Link
          to="/settings/estate"
          className="flex h-11 items-center gap-2 rounded-md border border-line bg-white px-2 hover:bg-paper-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        >
          <Avatar name={estateName} variant="tile" dimension="sm" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-semibold leading-tight text-content">
              {estateName}
            </span>
            {membership?.locality ? (
              <span className="block truncate text-tiny leading-tight text-content-secondary">
                {membership.locality}
              </span>
            ) : null}
          </span>
          <ChevronUpDownIcon
            className="h-4 w-4 shrink-0 text-content-muted"
            aria-hidden="true"
          />
        </Link>
      </div>

      <nav
        aria-label="Main"
        className="mt-3 flex min-h-0 flex-1 flex-col overflow-y-auto px-3"
      >
        {groupedLinks.map((navigationGroup) => (
          <div key={navigationGroup.label} className="mb-3">
            <p className="px-2.5 pb-1 text-tiny text-content-muted">
              {navigationGroup.label}
            </p>
            <ul className="space-y-0.5">
              {navigationGroup.links.map((navigationLink) => (
                <SidebarNavLink
                  key={navigationLink.href}
                  navigationLink={navigationLink}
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
            />
          ))}
        </ul>
      </nav>

      <LogoutMenu
        fullName={fullName}
        roleName={membership ? roleLabel(membership.role) : ""}
        onLogout={() => signOutPanel.open("sign-out")}
      />
    </div>
  );
};

export default SidebarContent;
