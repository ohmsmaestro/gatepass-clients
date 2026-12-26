import type { GatepassApiClient } from "@gatepass/api-client";
import { useAppLockStore, useSessionStore } from "@gatepass/mobile-shell";
import type { QueryClient } from "@tanstack/react-query";
import { copy } from "../../copy/en";
import { purgeTenancy } from "../../data/invalidate";
import { queryKeys } from "../../data/keys";
import { tenancyHeader } from "../../data/tenancyHeader";
import { type TenantAction, can, resolveTenantContext } from "../../lib/access";
import { usePendingNavigationStore } from "../../state/pendingNavigation";
import { navigationRef } from "./navigationRef";

/**
 * The in-app link table (tenant SYSTEM_DESIGN 9.3): what each
 * `gatepass://…` link and the universal invite link opens, and what the
 * signed-in user needs to open it. Links arrive from the OS, from a push
 * tap and from notification cards; all of them come through
 * `openDeepLink`.
 */

/** A screen pushed above the tabs, with its parameters. */
interface PushedTarget {
  kind: "pushed";
  routeName: string;
  params?: Record<string, unknown>;
}

/** One of the tabs, or a screen inside the Me tab. */
interface TabTarget {
  kind: "tab";
  tabName: "Home" | "Passes" | "Payments" | "MeStack";
  /** Screen of the Me tab's stack: `Tenancy`. */
  nestedRouteName?: string;
}

/** A pass by id: the screen depends on the pass type (22 / 24 / 26). */
interface PassTarget {
  kind: "pass";
  passId: string;
  /** The guard is asking the host (`?ask=`): the answer sheet opens. */
  isAsking: boolean;
}

/** The invite link: Join with an invite (07) with the code filled in. */
interface InviteTarget {
  kind: "invite";
  code: string;
}

type LinkDestination = PushedTarget | TabTarget | PassTarget | InviteTarget;

export interface LinkTarget {
  destination: LinkDestination;
  /** What the user must be allowed to do in the active home; none = any signed-in user. */
  requiredAction?: TenantAction;
}

const APP_SCHEME_PREFIX = "gatepass://";
const WEB_PREFIXES = ["https://gatepass.ng/", "https://www.gatepass.ng/"];

/** The path and query of a link the app owns, or `null` for any other URL. */
function splitLink(
  link: string,
): { segments: string[]; queryNames: ReadonlySet<string> } | null {
  const trimmedLink = link.trim();
  const ownedPrefix = [APP_SCHEME_PREFIX, ...WEB_PREFIXES].find((prefix) =>
    trimmedLink.toLowerCase().startsWith(prefix),
  );
  if (ownedPrefix === undefined) {
    return null;
  }
  const [pathText = "", queryText = ""] = trimmedLink
    .slice(ownedPrefix.length)
    .split("#")[0]!
    .split("?");
  return {
    segments: pathText
      .split("/")
      .filter((segment) => segment.length > 0)
      .map((segment) => decodeURIComponent(segment)),
    // Only the names matter (`?ask=early`); parsed by hand, since the
    // phone's `URLSearchParams` is partial.
    queryNames: new Set(
      queryText
        .split("&")
        .map((pair) => pair.split("=")[0] ?? "")
        .filter((name) => name.length > 0),
    ),
  };
}

function pushed(
  routeName: string,
  params?: Record<string, unknown>,
  requiredAction?: TenantAction,
): LinkTarget {
  return { destination: { kind: "pushed", routeName, params }, requiredAction };
}

/**
 * Resolves a link to what it opens. Pure: no navigation, no session.
 * Returns `null` for a link the app does not know.
 */
export function resolveLink(link: string): LinkTarget | null {
  const parts = splitLink(link);
  if (parts === null) {
    return null;
  }
  const [first, second, third] = parts.segments;
  switch (first) {
    // `https://gatepass.ng/i/{code}` and `gatepass://invite/{code}`.
    case "i":
    case "invite":
      return second
        ? { destination: { kind: "invite", code: second.toUpperCase() } }
        : null;
    case "home":
      return { destination: { kind: "tab", tabName: "Home" } };
    case "walk-in":
      return second
        ? pushed("WalkInRequest", { requestId: second }, "walkIn.answer")
        : null;
    case "passes":
      return second
        ? {
            destination: {
              kind: "pass",
              passId: second,
              isAsking: parts.queryNames.has("ask"),
            },
            requiredAction: "passes.manage",
          }
        : {
            destination: { kind: "tab", tabName: "Passes" },
            requiredAction: "passes.manage",
          };
    case "visits":
      return pushed("VisitLog");
    case "notifications":
      return pushed("Notifications");
    case "tenancy":
      if (second === "proposals" && third) {
        return pushed("TermsChange", { proposalId: third }, "tenancy.manage");
      }
      return {
        destination: {
          kind: "tab",
          tabName: "MeStack",
          nestedRouteName: "Tenancy",
        },
        requiredAction: "tenancy.manage",
      };
    case "bills":
      return pushed("Bills", undefined, "payments.make");
    case "pay":
      return second === "rent"
        ? pushed("PayRent", undefined, "payments.make")
        : null;
    case "payments":
      // 37, 38 or 39 by the intent's status: the pending screen watches the
      // intent and moves on by itself.
      return second
        ? pushed("TransferPending", { intentId: second }, "payments.make")
        : { destination: { kind: "tab", tabName: "Payments" } };
    case "receipts":
      return second
        ? pushed("Receipt", { reference: second }, "payments.make")
        : null;
    case "off-app-payments":
      return second
        ? pushed("ConfirmCash", { offAppPaymentId: second }, "payments.make")
        : null;
    case "disputes":
      return second
        ? pushed("DisputeSent", { disputeId: second }, "payments.make")
        : null;
    case "power":
      if (second === "purchases" && third) {
        return pushed("PowerPurchase", { purchaseId: third }, "power.buy");
      }
      return pushed("Power", undefined, "power.buy");
    case "settings":
      return second === "security" ? pushed("Security") : pushed("Settings");
    case "privacy":
      // `DATA_EXPORT_READY` names no route: the export screen reads the
      // export of the home and offers the download.
      return second === "export"
        ? pushed("DataExportRequested")
        : pushed("Privacy");
    case "support":
      return pushed("SupportChat");
    default:
      return null;
  }
}

/** What the signed-in app lends this module: it runs outside any screen. */
interface LinkServices {
  apiClient: GatepassApiClient;
  queryClient: QueryClient;
  showToast: (text: string) => void;
}

let linkServices: LinkServices | null = null;

/** Called by AppStack while it is mounted; `null` when it leaves. */
export function setLinkServices(services: LinkServices | null): void {
  linkServices = services;
}

function isSignedInStackMounted(): boolean {
  if (!navigationRef.isReady()) {
    return false;
  }
  return (
    navigationRef
      .getRootState()
      ?.routes.some((route) => route.name === "AppStack") ?? false
  );
}

function isAuthStackMounted(): boolean {
  if (!navigationRef.isReady()) {
    return false;
  }
  return (
    navigationRef
      .getRootState()
      ?.routes.some((route) => route.name === "AuthStack") ?? false
  );
}

function isUnlocked(): boolean {
  const lockStatus = useAppLockStore.getState().status;
  return lockStatus === "unlocked" || lockStatus === "disabled";
}

function navigateInApp(
  routeName: string,
  params?: Record<string, unknown>,
): void {
  navigationRef.navigate("AppStack", { screen: routeName, params });
}

function goHome(): void {
  navigateInApp("MainTabs", { screen: "Home" });
}

/** Home, with "You don’t have access to that for House 12." */
export function redirectHomeWithoutAccess(): void {
  const { memberships, activeTenancyId } = useSessionStore.getState();
  const tenantContext = resolveTenantContext(memberships, activeTenancyId);
  if (isSignedInStackMounted()) {
    goHome();
  }
  linkServices?.showToast(
    copy.foundation.links.noAccess(tenantContext?.unitLabel ?? ""),
  );
}

/** Staff → 24, event → 26, anything else → 22. */
function passRouteName(passType: string | undefined): string {
  if (passType === "STAFF") {
    return "StaffPass";
  }
  return passType === "EVENT" ? "EventLive" : "PassDetail";
}

/**
 * Opens a pass by id on the screen of its type. The type is taken from
 * the cached pass when there is one, else asked from the platform; when
 * that fails the pass detail opens and shows its own not-found state.
 */
async function openPass(passId: string, isAsking: boolean): Promise<void> {
  if (isAsking) {
    navigateInApp("PassDetail", { passId, ask: true });
    return;
  }
  const tenancyId = useSessionStore.getState().activeTenancyId;
  let passType: string | undefined;
  if (linkServices !== null && tenancyId !== null) {
    const { apiClient, queryClient } = linkServices;
    try {
      const pass = await queryClient.fetchQuery({
        queryKey: queryKeys.pass(tenancyId, passId),
        staleTime: 15_000,
        queryFn: async () => {
          const { data } = await apiClient.GET("/tenant/passes/{id}", {
            params: { header: tenancyHeader(), path: { id: passId } },
          });
          if (!data) {
            throw new Error("The pass answer was empty.");
          }
          return data;
        },
      });
      passType = pass.type;
    } catch {
      // The detail screen says what went wrong.
    }
  }
  if (isSignedInStackMounted()) {
    navigateInApp(passRouteName(passType), { passId });
  }
}

/**
 * Makes the home a link is about the active one (multi-home users; the
 * push names it in `data.tenancyId`). Ignored for a home the user is not in.
 */
function switchToHome(tenancyId: string | undefined): void {
  const session = useSessionStore.getState();
  if (
    tenancyId === undefined ||
    tenancyId === session.activeTenancyId ||
    resolveTenantContext(session.memberships, tenancyId) === null
  ) {
    return;
  }
  const previousTenancyId = session.activeTenancyId;
  session.setActiveTenancyId(tenancyId);
  if (previousTenancyId !== null && linkServices !== null) {
    purgeTenancy(linkServices.queryClient, previousTenancyId);
  }
}

function openTarget(target: LinkTarget): void {
  const { destination, requiredAction } = target;
  if (destination.kind === "invite") {
    // Signed in: "join another home" mode of the same screen.
    navigateInApp("JoinInvite", { code: destination.code });
    return;
  }
  if (requiredAction !== undefined) {
    const { memberships, activeTenancyId } = useSessionStore.getState();
    const tenantContext = resolveTenantContext(memberships, activeTenancyId);
    if (!can(tenantContext, requiredAction)) {
      redirectHomeWithoutAccess();
      return;
    }
  }
  switch (destination.kind) {
    case "pushed":
      navigateInApp(destination.routeName, destination.params);
      return;
    case "tab":
      navigateInApp("MainTabs", {
        screen: destination.tabName,
        params: destination.nestedRouteName
          ? { screen: destination.nestedRouteName }
          : undefined,
      });
      return;
    case "pass":
      void openPass(destination.passId, destination.isAsking);
      return;
  }
}

/**
 * Opens an in-app link (`gatepass://passes/{id}`, …; SYSTEM_DESIGN 9.3)
 * from code: a push tap, a notification card, a link from the OS. Returns
 * `false` when the link is not one the app knows.
 *
 * While the app is locked, signed out or still starting, the link is held
 * and opened once the user is in. A link the user's role may not open
 * lands on Home with "You don’t have access to that for House 12."
 */
export function openDeepLink(
  link: string,
  options?: { tenancyId?: string },
): boolean {
  const target = resolveLink(link);
  if (target === null) {
    return false;
  }
  const sessionStatus = useSessionStore.getState().status;

  // The invite link works signed out: it opens 07 with the code filled in.
  if (target.destination.kind === "invite" && sessionStatus === "signedOut") {
    if (isAuthStackMounted()) {
      navigationRef.navigate("AuthStack", {
        screen: "JoinInvite",
        params: { code: target.destination.code },
      });
    } else {
      usePendingNavigationStore.getState().holdLink({ link });
    }
    return true;
  }

  if (
    sessionStatus !== "signedIn" ||
    !isUnlocked() ||
    !isSignedInStackMounted()
  ) {
    usePendingNavigationStore
      .getState()
      .holdLink({ link, tenancyId: options?.tenancyId });
    return true;
  }
  switchToHome(options?.tenancyId);
  openTarget(target);
  return true;
}

/**
 * Whether the screen a link opens is the one on screen now, so a push
 * about it need not be announced (SYSTEM_DESIGN 9.2).
 */
export function isLinkTargetOpen(link: string): boolean {
  const target = resolveLink(link);
  if (target === null || !navigationRef.isReady()) {
    return false;
  }
  const currentRoute = navigationRef.getCurrentRoute();
  if (currentRoute === undefined) {
    return false;
  }
  const currentParams = (currentRoute.params ?? {}) as Record<string, unknown>;
  const { destination } = target;
  switch (destination.kind) {
    case "invite":
      return currentRoute.name === "JoinInvite";
    case "tab":
      return (
        currentRoute.name ===
          (destination.nestedRouteName ?? destination.tabName) ||
        (destination.tabName === "MeStack" &&
          destination.nestedRouteName === undefined &&
          currentRoute.name === "Me")
      );
    case "pass":
      return (
        ["PassDetail", "StaffPass", "EventLive"].includes(currentRoute.name) &&
        currentParams.passId === destination.passId
      );
    case "pushed":
      return (
        currentRoute.name === destination.routeName &&
        Object.entries(destination.params ?? {}).every(
          ([paramName, paramValue]) => currentParams[paramName] === paramValue,
        )
      );
  }
}

const REPLAY_RETRY_MILLISECONDS = 150;
const REPLAY_MAXIMUM_TRIES = 30;
let replayTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Opens the held link when the app can: the user is signed in and
 * unlocked (or signed out, for the invite link) and the navigator that
 * owns the target is mounted. The navigators mount a moment after the
 * session changes, so the check is repeated for a few seconds.
 */
function replayHeldLink(triesLeft: number = REPLAY_MAXIMUM_TRIES): void {
  if (replayTimer !== null) {
    clearTimeout(replayTimer);
    replayTimer = null;
  }
  const pendingNavigation = usePendingNavigationStore.getState();
  const heldLink = pendingNavigation.heldLink;
  if (heldLink === null) {
    return;
  }
  const target = resolveLink(heldLink.link);
  if (target === null) {
    pendingNavigation.takeHeldLink();
    return;
  }
  const sessionStatus = useSessionStore.getState().status;
  const canOpenSignedOut =
    sessionStatus === "signedOut" &&
    target.destination.kind === "invite" &&
    isAuthStackMounted();
  const canOpenSignedIn =
    sessionStatus === "signedIn" && isUnlocked() && isSignedInStackMounted();
  if (canOpenSignedOut || canOpenSignedIn) {
    pendingNavigation.takeHeldLink();
    openDeepLink(heldLink.link, { tenancyId: heldLink.tenancyId });
    return;
  }
  const isWaitingForNavigator =
    (sessionStatus === "signedIn" && isUnlocked()) ||
    (sessionStatus === "signedOut" && target.destination.kind === "invite");
  if (isWaitingForNavigator && triesLeft > 0) {
    replayTimer = setTimeout(
      () => replayHeldLink(triesLeft - 1),
      REPLAY_RETRY_MILLISECONDS,
    );
  }
}

// Whatever lets the user in (sign-in, unlock, a new link) tries the replay.
useSessionStore.subscribe((session, previousSession) => {
  if (session.status !== previousSession.status) {
    replayHeldLink();
  }
});
useAppLockStore.subscribe((lockState, previousLockState) => {
  if (lockState.status !== previousLockState.status) {
    replayHeldLink();
  }
});
usePendingNavigationStore.subscribe((pending, previousPending) => {
  if (
    pending.heldLink !== null &&
    pending.heldLink !== previousPending.heldLink
  ) {
    replayHeldLink();
  }
});

/** Tries the held link again; AppStack calls it once it is mounted. */
export function replayHeldLinkNow(): void {
  replayHeldLink();
}
