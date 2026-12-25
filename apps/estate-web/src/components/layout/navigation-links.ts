import {
  ArrowsRightLeftIcon,
  BanknotesIcon,
  CalendarDaysIcon,
  ChartBarIcon,
  Cog6ToothIcon,
  ExclamationTriangleIcon,
  HomeModernIcon,
  KeyIcon,
  LifebuoyIcon,
  MegaphoneIcon,
  NoSymbolIcon,
  ShieldCheckIcon,
  Squares2X2Icon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import type { ComponentType, SVGProps } from "react";
import type { ConsoleArea } from "@/api/interfaces/auth";
import type { LiveCounts } from "@/context/live-counts-context";

export interface NavigationLink {
  name: string;
  href: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Sidebar group label; `null` for the bottom links. */
  group: string | null;
  /** The link is rendered when the user holds at least one of these areas. */
  requiredAreas: readonly ConsoleArea[];
  /** Other path prefixes that keep this link active. */
  activePrefixes?: readonly string[];
  badge?: {
    count: keyof LiveCounts;
    variant: "danger" | "warning" | "neutral";
    label: string;
  };
}

/**
 * The one list of console destinations. The sidebar, the mobile drawer and
 * the current-page picker are all built from it, in this order.
 */
export const navigationLinks: readonly NavigationLink[] = [
  {
    name: "Overview",
    href: "/overview",
    icon: Squares2X2Icon,
    group: "Today",
    requiredAreas: [],
    activePrefixes: ["/setup"],
  },
  {
    name: "Gate activity",
    href: "/gate-activity",
    icon: ArrowsRightLeftIcon,
    group: "Today",
    requiredAreas: ["GATES"],
  },
  {
    name: "Incidents",
    href: "/incidents",
    icon: ExclamationTriangleIcon,
    group: "Today",
    requiredAreas: ["GATES"],
    badge: {
      count: "openIncidents",
      variant: "danger",
      label: "open incidents",
    },
  },
  {
    name: "Guards & gates",
    href: "/guards",
    icon: ShieldCheckIcon,
    group: "Security",
    requiredAreas: ["GUARDS"],
  },
  {
    name: "Shift roster",
    href: "/roster",
    icon: CalendarDaysIcon,
    group: "Security",
    requiredAreas: ["GUARDS"],
    badge: {
      count: "uncoveredShifts",
      variant: "warning",
      label: "shifts without a guard",
    },
  },
  {
    name: "Watchlist",
    href: "/watchlist",
    icon: NoSymbolIcon,
    group: "Security",
    requiredAreas: ["GATES"],
  },
  {
    name: "Houses & units",
    href: "/units",
    icon: HomeModernIcon,
    group: "People & property",
    requiredAreas: ["PEOPLE"],
  },
  {
    name: "Landlords",
    href: "/landlords",
    icon: KeyIcon,
    group: "People & property",
    requiredAreas: ["PEOPLE"],
    badge: {
      count: "pendingLandlordInvites",
      variant: "neutral",
      label: "landlord invites waiting",
    },
  },
  {
    name: "Residents",
    href: "/residents",
    icon: UsersIcon,
    group: "People & property",
    requiredAreas: ["PEOPLE"],
  },
  {
    name: "Levies & payments",
    href: "/levies",
    icon: BanknotesIcon,
    group: "Money & news",
    requiredAreas: ["MONEY"],
  },
  {
    name: "Announcements",
    href: "/announcements",
    icon: MegaphoneIcon,
    group: "Money & news",
    requiredAreas: [],
  },
  {
    name: "Reports",
    href: "/reports",
    icon: ChartBarIcon,
    group: "Money & news",
    requiredAreas: ["GATES", "MONEY"],
  },
  {
    name: "Settings",
    href: "/settings/estate",
    icon: Cog6ToothIcon,
    group: null,
    requiredAreas: [],
    activePrefixes: ["/settings"],
  },
  {
    name: "Help & support",
    href: "/help",
    icon: LifebuoyIcon,
    group: null,
    requiredAreas: [],
  },
];

/** A link is active for its list and its detail routes (`/incidents/*`). */
export function isNavigationLinkActive(
  navigationLink: NavigationLink,
  pathname: string,
): boolean {
  const activePrefixes = [
    navigationLink.href,
    ...(navigationLink.activePrefixes ?? []),
  ];
  return activePrefixes.some(
    (activePrefix) =>
      pathname === activePrefix || pathname.startsWith(`${activePrefix}/`),
  );
}

export interface NavigationGroup {
  label: string | null;
  links: NavigationLink[];
}

/** Groups consecutive links by their group label, keeping the list order. */
export function groupNavigationLinks(
  links: readonly NavigationLink[],
): NavigationGroup[] {
  const navigationGroups: NavigationGroup[] = [];
  for (const navigationLink of links) {
    const lastGroup = navigationGroups[navigationGroups.length - 1];
    if (lastGroup && lastGroup.label === navigationLink.group) {
      lastGroup.links.push(navigationLink);
    } else {
      navigationGroups.push({
        label: navigationLink.group,
        links: [navigationLink],
      });
    }
  }
  return navigationGroups;
}
