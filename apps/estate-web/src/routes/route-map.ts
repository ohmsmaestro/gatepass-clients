/**
 * The estate console route map, transcribed from
 * docs/04-estate-admin-web/ARCHITECTURE.md section 5 (all 58 screens).
 *
 * One entry per page. A screen that is drawn as a drawer, modal, palette
 * or toast over a page is an overlay STATE of that page, reached through a
 * query parameter, never a separate route. The routers, breadcrumbs and
 * placeholder pages are generated from this file.
 *
 * Plain TypeScript with no imports, so Node scripts can read it.
 */

export interface DesignScreen {
  screenNumber: number;
  title: string;
  designFile: string;
}

/** Areas a membership can hold; the route guard checks these. */
export type RouteArea = "GATES" | "GUARDS" | "PEOPLE" | "MONEY" | "SETTINGS";

export type OverlayKind = "drawer" | "modal" | "palette" | "toast";

export type OverlayParameterName =
  "modal" | "drawer" | "panel" | "visit" | "assign";

export interface OverlayState {
  kind: OverlayKind;
  /** Query parameter that opens the overlay; `null` for in-memory states. */
  parameter: OverlayParameterName | null;
  /** Parameter value; a `:name` value is a record id. */
  value: string | null;
  /** Panel width in px on the 1440 artboard. */
  width: number | null;
  /** File that will hold the real overlay. */
  component: string;
  /** The artboard; `null` for overlays the design does not draw. */
  designScreen: DesignScreen | null;
  note?: string;
}

export interface PageRoute {
  key: string;
  /** URL path as registered with the router. */
  path: string;
  /** Page file under `src/routes`, without the extension. */
  page: string;
  access: "public" | "signed-in";
  /** Sidebar group, used as the middle breadcrumb. */
  group: string | null;
  /** The user needs at least one of these areas; empty = every signed-in role. */
  requiredAreas: readonly RouteArea[];
  /** Breadcrumb and document title. */
  title: string;
  /** The artboard; `null` for pages the design does not draw. */
  designScreen: DesignScreen | null;
  notDesignedNote?: string;
  overlays: readonly OverlayState[];
}

/** Formats an artboard citation: `160 · Good afternoon, Funmi (WebOverview.dc.html)`. */
export function formatDesignScreenLabel(designScreen: DesignScreen): string {
  return `${designScreen.screenNumber} · ${designScreen.title} (${designScreen.designFile})`;
}

/** A URL for a route path with every `:parameter` replaced by a sample id. */
export function samplePathOf(path: string): string {
  return path.replace(/:[A-Za-z]+/g, "sample");
}

/**
 * Overlays reachable from every signed-in route (`?panel=`). The artboards
 * draw them over the Overview; their triggers live in the shell.
 */
export const globalOverlays: readonly OverlayState[] = [
  {
    kind: "drawer",
    parameter: "panel",
    value: "notifications",
    width: 440,
    component: "components/shell/notifications-panel.tsx",
    designScreen: {
      screenNumber: 161,
      title: "Notifications panel over the overview",
      designFile: "WebNotifications.dc.html",
    },
  },
  {
    kind: "palette",
    parameter: "panel",
    value: "search",
    width: 640,
    component: "components/shell/global-search.tsx",
    designScreen: {
      screenNumber: 162,
      title: "Global search over the overview",
      designFile: "WebSearch.dc.html",
    },
  },
  {
    kind: "modal",
    parameter: "panel",
    value: "sign-out",
    width: 440,
    component: "components/shell/sign-out-dialog.tsx",
    designScreen: {
      screenNumber: 163,
      title: "Sign-out confirm over the overview",
      designFile: "WebSignOut.dc.html",
    },
  },
];

export const pageRoutes: readonly PageRoute[] = [
  {
    key: "sign-in",
    path: "/sign-in",
    page: "auth/sign-in",
    access: "public",
    group: null,
    requiredAreas: [],
    title: "Sign in",
    designScreen: {
      screenNumber: 150,
      title: "Sign in",
      designFile: "WebSignIn.dc.html",
    },
    overlays: [],
  },
  {
    key: "confirm-device",
    path: "/sign-in/confirm",
    page: "auth/confirm-device",
    access: "public",
    group: null,
    requiredAreas: [],
    title: "Confirm it's you",
    designScreen: {
      screenNumber: 151,
      title: "Confirm it's you",
      designFile: "WebNewDevice.dc.html",
    },
    overlays: [],
  },
  {
    key: "forgot-password",
    path: "/forgot-password",
    page: "auth/forgot-password",
    access: "public",
    group: null,
    requiredAreas: [],
    title: "Reset password",
    designScreen: {
      screenNumber: 152,
      title: "Reset password",
      designFile: "WebForgot.dc.html",
    },
    overlays: [],
  },
  {
    key: "forgot-password-sent",
    path: "/forgot-password/sent",
    page: "auth/forgot-password-sent",
    access: "public",
    group: null,
    requiredAreas: [],
    title: "Check your email",
    designScreen: {
      screenNumber: 153,
      title: "Check your email",
      designFile: "WebForgotSent.dc.html",
    },
    overlays: [],
  },
  {
    key: "reset-password",
    path: "/reset-password/:token",
    page: "auth/reset-password",
    access: "public",
    group: null,
    requiredAreas: [],
    title: "New password",
    designScreen: {
      screenNumber: 154,
      title: "New password",
      designFile: "WebNewPassword.dc.html",
    },
    overlays: [],
  },
  {
    key: "password-changed",
    path: "/reset-password/done",
    page: "auth/password-changed",
    access: "public",
    group: null,
    requiredAreas: [],
    title: "Password changed",
    designScreen: {
      screenNumber: 155,
      title: "Password changed",
      designFile: "WebPasswordDone.dc.html",
    },
    overlays: [],
  },
  {
    key: "register",
    path: "/register",
    page: "auth/register",
    access: "public",
    group: null,
    requiredAreas: [],
    title: "Register your estate",
    designScreen: {
      screenNumber: 156,
      title: "Register your estate",
      designFile: "WebRequestAccess.dc.html",
    },
    overlays: [],
  },
  {
    key: "register-received",
    path: "/register/received",
    page: "auth/register-received",
    access: "public",
    group: null,
    requiredAreas: [],
    title: "Request received",
    designScreen: {
      screenNumber: 157,
      title: "Request received",
      designFile: "WebRequestSent.dc.html",
    },
    overlays: [],
  },
  {
    key: "welcome",
    path: "/welcome/:token",
    page: "auth/welcome",
    access: "public",
    group: null,
    requiredAreas: [],
    title: "Set your password",
    designScreen: {
      screenNumber: 158,
      title: "Set your password",
      designFile: "WebSetPassword.dc.html",
    },
    overlays: [],
  },
  {
    key: "link-expired",
    path: "/link-expired",
    page: "auth/link-expired",
    access: "public",
    group: null,
    requiredAreas: [],
    title: "Link expired",
    designScreen: null,
    notDesignedNote: "Expired or used reset, approval or invite link.",
    overlays: [],
  },
  {
    key: "public-help",
    path: "/public-help",
    page: "auth/public-help",
    access: "public",
    group: null,
    requiredAreas: [],
    title: "Help",
    designScreen: null,
    notDesignedNote: "Signed-out Help: contact channels and system status.",
    overlays: [],
  },
  {
    key: "legal",
    path: "/legal/:type",
    page: "auth/legal",
    access: "public",
    group: null,
    requiredAreas: [],
    title: "Legal",
    designScreen: null,
    notDesignedNote:
      "Estate terms and Privacy; text from GET /auth/legal/{type}.",
    overlays: [],
  },
  {
    key: "setup",
    path: "/setup",
    page: "setup",
    access: "signed-in",
    group: null,
    requiredAreas: [],
    title: "Overview",
    designScreen: {
      screenNumber: 159,
      title: "Let's set up Palm Estate",
      designFile: "WebSetupWelcome.dc.html",
    },
    overlays: [],
  },
  {
    key: "overview",
    path: "/overview",
    page: "overview",
    access: "signed-in",
    group: null,
    requiredAreas: [],
    title: "Overview",
    designScreen: {
      screenNumber: 160,
      title: "Good afternoon, Funmi — Overview dashboard",
      designFile: "WebOverview.dc.html",
    },
    overlays: [],
  },
  {
    key: "gate-activity",
    path: "/gate-activity",
    page: "gate-activity",
    access: "signed-in",
    group: "Today",
    requiredAreas: ["GATES"],
    title: "Gate activity",
    designScreen: {
      screenNumber: 164,
      title: "Gate activity",
      designFile: "WebGateActivity.dc.html",
    },
    overlays: [
      {
        kind: "drawer",
        parameter: "visit",
        value: ":visitId",
        width: 460,
        component: "components/gate/visit-drawer.tsx",
        designScreen: {
          screenNumber: 165,
          title: "Gate activity — visit detail",
          designFile: "WebVisitDetail.dc.html",
        },
      },
    ],
  },
  {
    key: "watchlist",
    path: "/watchlist",
    page: "watchlist",
    access: "signed-in",
    group: "Security",
    requiredAreas: ["GATES"],
    title: "Watchlist",
    designScreen: {
      screenNumber: 166,
      title: "Watchlist",
      designFile: "WebWatchlist.dc.html",
    },
    overlays: [
      {
        kind: "modal",
        parameter: "modal",
        value: "add",
        width: 580,
        component: "components/watchlist/add-watchlist-modal.tsx",
        designScreen: {
          screenNumber: 167,
          title: "Watchlist — ban a visitor",
          designFile: "WebBanVisitor.dc.html",
        },
        note: "Optional visitId or incidentId prefill.",
      },
    ],
  },
  {
    key: "incidents",
    path: "/incidents",
    page: "incidents",
    access: "signed-in",
    group: "Today",
    requiredAreas: ["GATES"],
    title: "Incidents",
    designScreen: {
      screenNumber: 168,
      title: "Incidents",
      designFile: "WebIncidents.dc.html",
    },
    overlays: [
      {
        kind: "toast",
        parameter: null,
        value: null,
        width: null,
        component: "components/toast/toast.ts",
        designScreen: {
          screenNumber: 171,
          title: "Incidents — incident closed",
          designFile: "WebIncidentClosed.dc.html",
        },
        note: "Undo toast after closing an incident; no URL change.",
      },
      {
        kind: "modal",
        parameter: "modal",
        value: "log",
        width: null,
        component: "components/incidents/log-incident-modal.tsx",
        designScreen: null,
        note: "Log an incident.",
      },
    ],
  },
  {
    key: "incident-detail",
    path: "/incidents/:incidentId",
    page: "incident-detail",
    access: "signed-in",
    group: "Today",
    requiredAreas: ["GATES"],
    title: "Incident",
    designScreen: {
      screenNumber: 169,
      title: "Gate 1 — incident detail",
      designFile: "WebIncidentDetail.dc.html",
    },
    overlays: [
      {
        kind: "modal",
        parameter: "modal",
        value: "close",
        width: 580,
        component: "components/incidents/close-incident-modal.tsx",
        designScreen: {
          screenNumber: 170,
          title: "Gate 1 — close incident",
          designFile: "WebCloseIncident.dc.html",
        },
      },
    ],
  },
  {
    key: "guards",
    path: "/guards",
    page: "guards",
    access: "signed-in",
    group: "Security",
    requiredAreas: ["GUARDS"],
    title: "Guards & gates",
    designScreen: {
      screenNumber: 172,
      title: "Guards & gates",
      designFile: "WebGuards.dc.html",
    },
    overlays: [
      {
        kind: "drawer",
        parameter: "drawer",
        value: "add-guard",
        width: 460,
        component: "components/guards/add-guard-drawer.tsx",
        designScreen: {
          screenNumber: 174,
          title: "Guards & gates — add guard",
          designFile: "WebAddGuard.dc.html",
        },
      },
      {
        kind: "modal",
        parameter: "modal",
        value: "guard-added",
        width: 460,
        component: "components/guards/guard-added-modal.tsx",
        designScreen: {
          screenNumber: 175,
          title: "Guards & gates — guard added",
          designFile: "WebGuardAdded.dc.html",
        },
        note: "Result held in memory; a reload drops the modal.",
      },
      {
        kind: "modal",
        parameter: "modal",
        value: "enrol-phone",
        width: 560,
        component: "components/guards/enrol-phone-modal.tsx",
        designScreen: {
          screenNumber: 176,
          title: "Guards & gates — enrol gate phone",
          designFile: "WebEnrolPhone.dc.html",
        },
        note: "Optional gateId.",
      },
      {
        kind: "drawer",
        parameter: "drawer",
        value: "edit-guard",
        width: 460,
        component: "components/guards/add-guard-drawer.tsx",
        designScreen: null,
        note: "Edit guard (guardId).",
      },
      {
        kind: "modal",
        parameter: "modal",
        value: "revoke-phone",
        width: null,
        component: "components/guards/revoke-phone-dialog.tsx",
        designScreen: null,
        note: "Phone lost or stolen (deviceId).",
      },
    ],
  },
  {
    key: "guard-detail",
    path: "/guards/:guardId",
    page: "guard-detail",
    access: "signed-in",
    group: "Security",
    requiredAreas: ["GUARDS"],
    title: "Guard",
    designScreen: {
      screenNumber: 173,
      title: "Musa Abubakar — guard detail",
      designFile: "WebGuardDetail.dc.html",
    },
    overlays: [
      {
        kind: "modal",
        parameter: "modal",
        value: "reset-pin",
        width: 480,
        component: "components/guards/reset-pin-modal.tsx",
        designScreen: {
          screenNumber: 177,
          title: "Musa Abubakar — reset guard PIN",
          designFile: "WebResetGuardPin.dc.html",
        },
      },
      {
        kind: "modal",
        parameter: "modal",
        value: "remove",
        width: null,
        component: "components/guards/remove-guard-dialog.tsx",
        designScreen: null,
        note: "Remove guard.",
      },
    ],
  },
  {
    key: "roster",
    path: "/roster",
    page: "roster",
    access: "signed-in",
    group: "Security",
    requiredAreas: ["GUARDS"],
    title: "Shift roster",
    designScreen: {
      screenNumber: 178,
      title: "Shift roster",
      designFile: "WebShifts.dc.html",
    },
    overlays: [
      {
        kind: "drawer",
        parameter: "assign",
        value: ":shiftId",
        width: 440,
        component: "components/roster/assign-shift-drawer.tsx",
        designScreen: {
          screenNumber: 179,
          title: "Shift roster — assign shift",
          designFile: "WebAssignShift.dc.html",
        },
      },
      {
        kind: "toast",
        parameter: null,
        value: null,
        width: null,
        component: "components/toast/toast.ts",
        designScreen: {
          screenNumber: 180,
          title: "Shift roster — published",
          designFile: "WebShiftsPublished.dc.html",
        },
        note: "Published chip and toast after publishing; no URL change.",
      },
      {
        kind: "modal",
        parameter: "modal",
        value: "copy-week",
        width: null,
        component: "components/roster/copy-week-dialog.tsx",
        designScreen: null,
        note: "Copy last week confirm.",
      },
      {
        kind: "modal",
        parameter: "modal",
        value: "changes",
        width: null,
        component: "components/roster/publish-changes-modal.tsx",
        designScreen: null,
        note: "View changes.",
      },
    ],
  },
  {
    key: "units",
    path: "/units",
    page: "units",
    access: "signed-in",
    group: "People & property",
    requiredAreas: ["PEOPLE"],
    title: "Houses & units",
    designScreen: {
      screenNumber: 181,
      title: "Houses & units",
      designFile: "WebProperties.dc.html",
    },
    overlays: [
      {
        kind: "drawer",
        parameter: "drawer",
        value: "add",
        width: 460,
        component: "components/units/add-unit-drawer.tsx",
        designScreen: {
          screenNumber: 183,
          title: "Houses & units — add unit",
          designFile: "WebAddUnit.dc.html",
        },
      },
      {
        kind: "modal",
        parameter: "modal",
        value: "import",
        width: 600,
        component: "components/units/import-units-modal.tsx",
        designScreen: {
          screenNumber: 184,
          title: "Houses & units — import units",
          designFile: "WebImportUnits.dc.html",
        },
        note: "Optional job=:jobId.",
      },
    ],
  },
  {
    key: "unit-detail",
    path: "/units/:unitId",
    page: "unit-detail",
    access: "signed-in",
    group: "People & property",
    requiredAreas: ["PEOPLE"],
    title: "Unit",
    designScreen: {
      screenNumber: 182,
      title: "House 12 — unit detail",
      designFile: "WebUnitDetail.dc.html",
    },
    overlays: [
      {
        kind: "drawer",
        parameter: "drawer",
        value: "edit",
        width: 460,
        component: "components/units/add-unit-drawer.tsx",
        designScreen: null,
        note: "Edit unit.",
      },
    ],
  },
  {
    key: "landlords",
    path: "/landlords",
    page: "landlords",
    access: "signed-in",
    group: "People & property",
    requiredAreas: ["PEOPLE"],
    title: "Landlords",
    designScreen: {
      screenNumber: 185,
      title: "Landlords",
      designFile: "WebLandlords.dc.html",
    },
    overlays: [
      {
        kind: "modal",
        parameter: "modal",
        value: "invite",
        width: 580,
        component: "components/landlords/invite-landlord-modal.tsx",
        designScreen: {
          screenNumber: 187,
          title: "Landlords — invite landlord",
          designFile: "WebInviteLandlord.dc.html",
        },
        note: "Optional unitId.",
      },
      {
        kind: "modal",
        parameter: "modal",
        value: "invite-sent",
        width: 460,
        component: "components/landlords/invite-sent-modal.tsx",
        designScreen: {
          screenNumber: 188,
          title: "Landlords — invite sent",
          designFile: "WebInviteSent.dc.html",
        },
        note: "Result held in memory.",
      },
      {
        kind: "modal",
        parameter: "modal",
        value: "cancel-invite",
        width: null,
        component: "components/landlords/cancel-invite-dialog.tsx",
        designScreen: null,
        note: "Cancel invite confirm (inviteId).",
      },
    ],
  },
  {
    key: "landlord-detail",
    path: "/landlords/:landlordId",
    page: "landlord-detail",
    access: "signed-in",
    group: "People & property",
    requiredAreas: ["PEOPLE"],
    title: "Landlord",
    designScreen: {
      screenNumber: 186,
      title: "Emeka Okafor — landlord detail",
      designFile: "WebLandlordDetail.dc.html",
    },
    overlays: [],
  },
  {
    key: "residents",
    path: "/residents",
    page: "residents",
    access: "signed-in",
    group: "People & property",
    requiredAreas: ["PEOPLE"],
    title: "Residents",
    designScreen: {
      screenNumber: 189,
      title: "Residents",
      designFile: "WebResidents.dc.html",
    },
    overlays: [],
  },
  {
    key: "resident-detail",
    path: "/residents/:tenancyId",
    page: "resident-detail",
    access: "signed-in",
    group: "People & property",
    requiredAreas: ["PEOPLE"],
    title: "Resident",
    designScreen: {
      screenNumber: 190,
      title: "Adaeze Obi — resident detail",
      designFile: "WebResidentDetail.dc.html",
    },
    overlays: [
      {
        kind: "modal",
        parameter: "modal",
        value: "pause",
        width: 540,
        component: "components/residents/pause-access-modal.tsx",
        designScreen: {
          screenNumber: 191,
          title: "Adaeze Obi — suspend access",
          designFile: "WebSuspendAccess.dc.html",
        },
      },
      {
        kind: "modal",
        parameter: "modal",
        value: "resume",
        width: null,
        component: "components/residents/resume-access-dialog.tsx",
        designScreen: null,
        note: "Resume access.",
      },
    ],
  },
  {
    key: "levies",
    path: "/levies",
    page: "levies",
    access: "signed-in",
    group: "Money & news",
    requiredAreas: ["MONEY"],
    title: "Levies & payments",
    designScreen: {
      screenNumber: 192,
      title: "Levies & payments",
      designFile: "WebLevies.dc.html",
    },
    overlays: [
      {
        kind: "modal",
        parameter: "modal",
        value: "bill",
        width: 560,
        component: "components/levies/bill-levy-modal.tsx",
        designScreen: {
          screenNumber: 194,
          title: "Levies & payments — bill a levy",
          designFile: "WebBillLevy.dc.html",
        },
      },
      {
        kind: "modal",
        parameter: "modal",
        value: "billed",
        width: 460,
        component: "components/levies/levy-billed-modal.tsx",
        designScreen: {
          screenNumber: 195,
          title: "Levies & payments — levy billed",
          designFile: "WebLevyBilled.dc.html",
        },
        note: "Result held in memory.",
      },
      {
        kind: "modal",
        parameter: "modal",
        value: "settlements",
        width: null,
        component: "components/levies/settlements-modal.tsx",
        designScreen: null,
        note: "Settlements list.",
      },
    ],
  },
  {
    key: "levy-detail",
    path: "/levies/:levyId",
    page: "levy-detail",
    access: "signed-in",
    group: "Money & news",
    requiredAreas: ["MONEY"],
    title: "Levy",
    designScreen: {
      screenNumber: 193,
      title: "Q1 2027 — levy detail",
      designFile: "WebLevyDetail.dc.html",
    },
    overlays: [
      {
        kind: "modal",
        parameter: "modal",
        value: "due-date",
        width: null,
        component: "components/levies/change-due-date-modal.tsx",
        designScreen: null,
        note: "Change due date.",
      },
    ],
  },
  {
    key: "announcements",
    path: "/announcements",
    page: "announcements",
    access: "signed-in",
    group: "Money & news",
    requiredAreas: [],
    title: "Announcements",
    designScreen: {
      screenNumber: 196,
      title: "Announcements",
      designFile: "WebAnnouncements.dc.html",
    },
    overlays: [
      {
        kind: "modal",
        parameter: "modal",
        value: "sent",
        width: 460,
        component: "components/announcements/announcement-sent-modal.tsx",
        designScreen: {
          screenNumber: 197,
          title: "Announcements — sent",
          designFile: "WebAnnouncementSent.dc.html",
        },
        note: "Result held in memory.",
      },
    ],
  },
  {
    key: "reports",
    path: "/reports",
    page: "reports",
    access: "signed-in",
    group: "Money & news",
    requiredAreas: ["GATES", "MONEY"],
    title: "Reports",
    designScreen: {
      screenNumber: 198,
      title: "Reports",
      designFile: "WebReports.dc.html",
    },
    overlays: [],
  },
  {
    key: "settings-estate",
    path: "/settings/estate",
    page: "settings/estate",
    access: "signed-in",
    group: "Settings",
    requiredAreas: [],
    title: "Estate & gates",
    designScreen: {
      screenNumber: 199,
      title: "Settings — Estate & gates",
      designFile: "WebSettings.dc.html",
    },
    overlays: [
      {
        kind: "modal",
        parameter: "modal",
        value: "gate",
        width: null,
        component: "components/settings/gate-editor-modal.tsx",
        designScreen: null,
        note: "Gate editor (gateId, or gateId=new).",
      },
      {
        kind: "modal",
        parameter: "modal",
        value: "account",
        width: null,
        component: "components/settings/estate-account-modal.tsx",
        designScreen: null,
        note: "Estate account change.",
      },
      {
        kind: "modal",
        parameter: "modal",
        value: "rules",
        width: null,
        component: "components/settings/estate-rules-modal.tsx",
        designScreen: null,
        note: "Estate rules document: upload or replace (estate managers).",
      },
      {
        kind: "modal",
        parameter: "modal",
        value: "remove-rules",
        width: null,
        component: "components/settings/remove-estate-rules-dialog.tsx",
        designScreen: null,
        note: "Estate rules document: confirm removal (estate managers).",
      },
    ],
  },
  {
    key: "settings-visitor-rules",
    path: "/settings/visitor-rules",
    page: "settings/visitor-rules",
    access: "signed-in",
    group: "Settings",
    requiredAreas: [],
    title: "Visitor rules",
    designScreen: {
      screenNumber: 200,
      title: "Settings — Visitor rules",
      designFile: "WebVisitorRules.dc.html",
    },
    overlays: [],
  },
  {
    key: "settings-team",
    path: "/settings/team",
    page: "settings/team",
    access: "signed-in",
    group: "Settings",
    requiredAreas: ["SETTINGS"],
    title: "Team & roles",
    designScreen: {
      screenNumber: 201,
      title: "Settings — Team & roles",
      designFile: "WebTeam.dc.html",
    },
    overlays: [
      {
        kind: "modal",
        parameter: "modal",
        value: "invite",
        width: 560,
        component: "components/settings/invite-team-modal.tsx",
        designScreen: {
          screenNumber: 202,
          title: "Settings — Invite team member",
          designFile: "WebInviteTeam.dc.html",
        },
      },
      {
        kind: "modal",
        parameter: "modal",
        value: "edit",
        width: null,
        component: "components/settings/edit-member-modal.tsx",
        designScreen: null,
        note: "Edit role or remove member (memberId).",
      },
    ],
  },
  {
    key: "settings-account",
    path: "/settings/account",
    page: "settings/account",
    access: "signed-in",
    group: "Settings",
    requiredAreas: [],
    title: "My account",
    designScreen: {
      screenNumber: 203,
      title: "Settings — My account",
      designFile: "WebAccount.dc.html",
    },
    overlays: [
      {
        kind: "modal",
        parameter: "modal",
        value: "change-password",
        width: 500,
        component: "components/settings/change-password-modal.tsx",
        designScreen: {
          screenNumber: 204,
          title: "Settings — Change password",
          designFile: "WebChangePassword.dc.html",
        },
      },
    ],
  },
  {
    key: "settings-notifications",
    path: "/settings/notifications",
    page: "settings/notifications",
    access: "signed-in",
    group: "Settings",
    requiredAreas: [],
    title: "Notifications",
    designScreen: {
      screenNumber: 205,
      title: "Settings — Notification preferences",
      designFile: "WebNotifPrefs.dc.html",
    },
    overlays: [],
  },
  {
    key: "settings-activity-log",
    path: "/settings/activity-log",
    page: "settings/activity-log",
    access: "signed-in",
    group: "Settings",
    requiredAreas: ["SETTINGS"],
    title: "Activity log",
    designScreen: {
      screenNumber: 206,
      title: "Settings — Activity log",
      designFile: "WebAuditLog.dc.html",
    },
    overlays: [],
  },
  {
    key: "help",
    path: "/help",
    page: "help",
    access: "signed-in",
    group: null,
    requiredAreas: [],
    title: "Help & support",
    designScreen: {
      screenNumber: 207,
      title: "Help & support",
      designFile: "WebHelp.dc.html",
    },
    overlays: [],
  },
  {
    key: "no-access",
    path: "/no-access",
    page: "no-access",
    access: "signed-in",
    group: null,
    requiredAreas: [],
    title: "No access",
    designScreen: null,
    notDesignedNote: "Shown when the user's role does not allow a page.",
    overlays: [],
  },
];

const pageRoutesByKey = new Map(
  pageRoutes.map((pageRoute) => [pageRoute.key, pageRoute]),
);

export function findPageRoute(pageKey: string): PageRoute | undefined {
  return pageRoutesByKey.get(pageKey);
}

/** Every artboard the map covers, pages and overlay states together. */
export function listDesignScreens(): DesignScreen[] {
  const overlayStates = [
    ...globalOverlays,
    ...pageRoutes.flatMap((pageRoute) => pageRoute.overlays),
  ];
  return [
    ...pageRoutes.map((pageRoute) => pageRoute.designScreen),
    ...overlayStates.map((overlayState) => overlayState.designScreen),
  ].filter(
    (designScreen): designScreen is DesignScreen => designScreen !== null,
  );
}
