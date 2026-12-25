/**
 * Page key → lazily loaded page component, one entry per page of
 * `routes/route-map.ts`. A page added to the map is added here too.
 */
import { type ComponentType, lazy, type LazyExoticComponent } from "react";

export const authenticatedPages: Record<
  string,
  LazyExoticComponent<ComponentType>
> = {
  setup: lazy(() => import("@/routes/setup")),
  overview: lazy(() => import("@/routes/overview")),
  "gate-activity": lazy(() => import("@/routes/gate-activity")),
  watchlist: lazy(() => import("@/routes/watchlist")),
  incidents: lazy(() => import("@/routes/incidents")),
  "incident-detail": lazy(() => import("@/routes/incident-detail")),
  guards: lazy(() => import("@/routes/guards")),
  "guard-detail": lazy(() => import("@/routes/guard-detail")),
  roster: lazy(() => import("@/routes/roster")),
  units: lazy(() => import("@/routes/units")),
  "unit-detail": lazy(() => import("@/routes/unit-detail")),
  landlords: lazy(() => import("@/routes/landlords")),
  "landlord-detail": lazy(() => import("@/routes/landlord-detail")),
  residents: lazy(() => import("@/routes/residents")),
  "resident-detail": lazy(() => import("@/routes/resident-detail")),
  levies: lazy(() => import("@/routes/levies")),
  "levy-detail": lazy(() => import("@/routes/levy-detail")),
  announcements: lazy(() => import("@/routes/announcements")),
  reports: lazy(() => import("@/routes/reports")),
  "settings-estate": lazy(() => import("@/routes/settings/estate")),
  "settings-visitor-rules": lazy(
    () => import("@/routes/settings/visitor-rules"),
  ),
  "settings-team": lazy(() => import("@/routes/settings/team")),
  "settings-account": lazy(() => import("@/routes/settings/account")),
  "settings-notifications": lazy(
    () => import("@/routes/settings/notifications"),
  ),
  "settings-activity-log": lazy(() => import("@/routes/settings/activity-log")),
  help: lazy(() => import("@/routes/help")),
  "no-access": lazy(() => import("@/routes/no-access")),
};
