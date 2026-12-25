/**
 * Page key → lazily loaded page component, one entry per page of
 * `routes/route-map.ts`. A page added to the map is added here too.
 */
import { type ComponentType, lazy, type LazyExoticComponent } from "react";

export const unauthenticatedPages: Record<
  string,
  LazyExoticComponent<ComponentType>
> = {
  "sign-in": lazy(() => import("@/routes/auth/sign-in")),
  "confirm-device": lazy(() => import("@/routes/auth/confirm-device")),
  "forgot-password": lazy(() => import("@/routes/auth/forgot-password")),
  "forgot-password-sent": lazy(
    () => import("@/routes/auth/forgot-password-sent"),
  ),
  "reset-password": lazy(() => import("@/routes/auth/reset-password")),
  "password-changed": lazy(() => import("@/routes/auth/password-changed")),
  register: lazy(() => import("@/routes/auth/register")),
  "register-received": lazy(() => import("@/routes/auth/register-received")),
  welcome: lazy(() => import("@/routes/auth/welcome")),
  "link-expired": lazy(() => import("@/routes/auth/link-expired")),
  "public-help": lazy(() => import("@/routes/auth/public-help")),
  legal: lazy(() => import("@/routes/auth/legal")),
};
