/**
 * Typed description of an app's navigation map.
 *
 * Each mobile app transcribes the navigation table of its ARCHITECTURE.md into
 * `src/navigation/route-map.ts` using these types. Navigators, the placeholder
 * screens and the route-name types are all generated from that one data file.
 *
 * This file must stay free of React and React Native imports so it can be
 * type-checked and read by plain Node scripts.
 */

/** One artboard on the design canvas, cited as `NN · Title (Name.dc.html)`. */
export interface DesignScreenReference {
  screenNumber: number;
  title: string;
  designFile: string;
}

export type DesignNavigatorType = "stack" | "tabs";

export interface DesignNavigatorDefinition {
  /** Navigator name as written in the ARCHITECTURE document, e.g. `AuthStack`. */
  name: string;
  type: DesignNavigatorType;
  /** Name of the navigator that hosts this one; `null` for the root navigator. */
  parent: string | null;
  /** Tab label when the parent is a tab navigator. */
  tabLabel?: string;
}

/**
 * - `screen`: a normal pushed or tab screen.
 * - `sheet`: a bottom sheet or dialog presented as a transparent modal.
 * - `overlay`: drawn above the navigation container in the finished app
 *   (app lock); registered as a route in M0 only so it can be clicked through.
 * - `external`: lives outside the app (public web page, OS notification);
 *   registered as a route in M0 only so the flow can be clicked through.
 */
export type DesignRouteKind = "screen" | "sheet" | "overlay" | "external";

export interface DesignRouteExit {
  /** The control or event that triggers the exit, in the design's words. */
  label: string;
  /** Route name to navigate to; `null` when the exit stays in place or leaves the app. */
  target: string | null;
  /** Condition or destination detail, e.g. "known device" or "system dialler". */
  note?: string;
}

export interface DesignRouteDefinition {
  /** Route name exactly as in the ARCHITECTURE navigation map. */
  name: string;
  /** Navigator that registers the route. */
  navigator: string;
  /** Other navigators that also register the same route (same screen, second entry). */
  alsoRegisteredIn?: readonly string[];
  /** Presentation group inside the navigator, e.g. `Flow`, `Sheets`, `Modals`. */
  group?: string;
  kind: DesignRouteKind;
  /** Feature folder under `src/features` that will own the real screen. */
  featureFolder: string;
  /** Artboards this route covers. Empty for routes the design does not draw. */
  designScreens: readonly DesignScreenReference[];
  /** Route parameters as described in the navigation map, verbatim. */
  parameters?: string;
  /** For routes without an artboard: what they are built from or used for. */
  notDesignedNote?: string;
  /** Tab label when the route is registered directly in a tab navigator. */
  tabLabel?: string;
  exits: readonly DesignRouteExit[];
}

/** Union of the route names in a route map declared `as const`. */
export type DesignRouteName<Routes extends readonly DesignRouteDefinition[]> =
  Routes[number]["name"];

/**
 * Compile-time check that every exit target is a registered route name.
 * Resolves to `true` when the map is consistent, otherwise to the union of
 * the unknown target names so the compiler error lists them.
 *
 * Usage: `const exitTargetsAreRegistered: UnregisteredExitTargets<typeof routes> = true;`
 */
export type UnregisteredExitTargets<
  Routes extends readonly DesignRouteDefinition[],
> =
  Exclude<
    NonNullable<Routes[number]["exits"][number]["target"]>,
    Routes[number]["name"]
  > extends never
    ? true
    : Exclude<
        NonNullable<Routes[number]["exits"][number]["target"]>,
        Routes[number]["name"]
      >;

/** Formats an artboard citation: `16 · Tenant home (Main.dc.html)`. */
export function formatDesignScreenLabel(
  designScreen: DesignScreenReference,
): string {
  const paddedScreenNumber = String(designScreen.screenNumber).padStart(2, "0");
  return `${paddedScreenNumber} · ${designScreen.title} (${designScreen.designFile})`;
}
