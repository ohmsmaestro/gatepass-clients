// Counts the design screens each app's route map covers and compares them
// with the canvas: tenant 01–66, guard 67–99, landlord 100–149,
// estate console 150–207. Also checks that route names are unique and that
// every exit of a mobile route leads to a registered route.
//
//   pnpm check:routes
//
// The route maps are plain TypeScript data files with type-only imports,
// so Node (22.18 or newer) loads them directly.

import { tenantRoutes } from "../apps/tenant/src/navigation/route-map.ts";
import { guardRoutes } from "../apps/guard/src/navigation/route-map.ts";
import { landlordRoutes } from "../apps/landlord/src/navigation/route-map.ts";
import {
  listDesignScreens,
  pageRoutes,
  globalOverlays,
} from "../apps/estate-web/src/routes/route-map.ts";

const EXPECTED_SCREEN_RANGES = {
  tenant: { first: 1, last: 66 },
  guard: { first: 67, last: 99 },
  landlord: { first: 100, last: 149 },
  estate: { first: 150, last: 207 },
};

const problems = [];

function checkScreenCoverage(appName, coveredScreenNumbers) {
  const { first, last } = EXPECTED_SCREEN_RANGES[appName];
  const coveredSet = new Set(coveredScreenNumbers);
  const missingScreenNumbers = [];
  for (let screenNumber = first; screenNumber <= last; screenNumber += 1) {
    if (!coveredSet.has(screenNumber)) {
      missingScreenNumbers.push(screenNumber);
    }
  }
  const outsideRange = [...coveredSet].filter(
    (screenNumber) => screenNumber < first || screenNumber > last,
  );
  if (missingScreenNumbers.length > 0) {
    problems.push(
      `${appName}: screens not covered: ${missingScreenNumbers.join(", ")}`,
    );
  }
  if (outsideRange.length > 0) {
    problems.push(
      `${appName}: screens outside ${first}–${last}: ${outsideRange.join(", ")}`,
    );
  }
  return { expected: last - first + 1, covered: coveredSet.size };
}

function summarizeMobileApp(appName, routes) {
  const routeNames = routes.map((route) => route.name);
  const duplicateNames = routeNames.filter(
    (routeName, position) => routeNames.indexOf(routeName) !== position,
  );
  if (duplicateNames.length > 0) {
    problems.push(
      `${appName}: duplicate route names: ${duplicateNames.join(", ")}`,
    );
  }
  const registeredNames = new Set(routeNames);
  for (const route of routes) {
    for (const exit of route.exits) {
      if (exit.target !== null && !registeredNames.has(exit.target)) {
        problems.push(
          `${appName}: ${route.name} exits to unknown route ${exit.target}`,
        );
      }
    }
  }
  const coverage = checkScreenCoverage(
    appName,
    routes.flatMap((route) =>
      route.designScreens.map((designScreen) => designScreen.screenNumber),
    ),
  );
  return {
    app: appName,
    "design screens": coverage.expected,
    "screens covered": coverage.covered,
    "routes registered": routes.length,
    "routes with an artboard": routes.filter(
      (route) => route.designScreens.length > 0,
    ).length,
    "routes not designed": routes.filter(
      (route) => route.designScreens.length === 0,
    ).length,
  };
}

function summarizeEstateConsole() {
  const coverage = checkScreenCoverage(
    "estate",
    listDesignScreens().map((designScreen) => designScreen.screenNumber),
  );
  const overlayStates = [
    ...globalOverlays,
    ...pageRoutes.flatMap((pageRoute) => pageRoute.overlays),
  ];
  return {
    app: "estate",
    "design screens": coverage.expected,
    "screens covered": coverage.covered,
    "routes registered": pageRoutes.length,
    "routes with an artboard": pageRoutes.filter(
      (pageRoute) => pageRoute.designScreen !== null,
    ).length,
    "routes not designed": pageRoutes.filter(
      (pageRoute) => pageRoute.designScreen === null,
    ).length,
    "overlay states with an artboard": overlayStates.filter(
      (overlayState) => overlayState.designScreen !== null,
    ).length,
    "overlay states not designed": overlayStates.filter(
      (overlayState) => overlayState.designScreen === null,
    ).length,
  };
}

console.table([
  summarizeMobileApp("tenant", tenantRoutes),
  summarizeMobileApp("guard", guardRoutes),
  summarizeMobileApp("landlord", landlordRoutes),
  summarizeEstateConsole(),
]);

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log(
  "Every design screen 01–207 is covered by a registered route or overlay state.",
);
