/**
 * Lint rules of the tenant and landlord apps and of `packages/mobile-ui`:
 * the layering rules of each app's ARCHITECTURE section 3 and the token
 * rules (no raw hex colour, no raw font family; in the landlord app and
 * in `packages/mobile-ui` also no corner radius outside the listed ones). Spread into the root
 * `eslint.config.mjs`.
 */
import path from "node:path";

const HEX_COLOUR = {
  selector: "Literal[value=/^#[0-9A-Fa-f]{3,8}$/]",
  message: "Take colours from @gatepass/tokens instead of a raw hex value.",
};

const RAW_FONT_FAMILY = {
  selector:
    "Property[key.name='fontFamily'] > :matches(Literal, TemplateLiteral)",
  message:
    "Take the font from @gatepass/tokens (fontFamily) instead of naming it.",
};

/**
 * A corner radius comes from the theme (`theme.radii`, or `radii` of
 * @gatepass/tokens): 28, 20, 16, 12, 10 or 999. A number written into a
 * `border…Radius` that is not one of them (0 is allowed: a square corner)
 * is a radius the design does not list (TICKETS LND-102).
 */
const UNLISTED_RADIUS = {
  selector:
    "Property[key.name=/^border\\w*Radius$/] > Literal[raw=/^(?!(0|10|12|16|20|28|999)$)[0-9.]+$/]",
  message:
    "Take the radius from @gatepass/tokens (radii: 28, 20, 16, 12, 10, 999) instead of an unlisted number.",
};

/** Pass, visit, walk-in and gate data never reaches the landlord app. */
const GATE_TYPE_NAME = "(Pass(?!word)|Visit|WalkIn|GateEvent|GateRequest)";
const LANDLORD_PRIVACY = [
  {
    selector: `TSTypeReference[typeName.name='Schema'] TSLiteralType > Literal[value=/${GATE_TYPE_NAME}/]`,
    message:
      "Pass, visit, walk-in and gate types may not be used in the landlord app (privacy boundary).",
  },
  {
    selector:
      "Literal[value=/^\\u002F(tenant\\u002F(passes|visits|walk-ins)|guard|gate)(\\u002F|$)/]",
    message:
      "Pass, visit, walk-in and gate endpoints may not be called from the landlord app (privacy boundary).",
  },
];

/** What a screen may take from the API client: the error class and types. */
const API_CLIENT_NAMES_ALLOWED_IN_SCREENS = new Set(["AppError"]);

function featureOf(filePath) {
  const match = /[\\/]src[\\/]features[\\/]([^\\/]+)[\\/](.*)$/.exec(filePath);
  return match === null ? null : { name: match[1], rest: match[2] };
}

const gatepassMobilePlugin = {
  rules: {
    /**
     * A feature imports another feature only through its public files:
     * `index.ts` (the route registrations) and `shared.ts` (hooks, services
     * and models, with no screen behind them, so that using one never pulls
     * a feature's screens into a require cycle). `../../passes` and
     * `../../passes/shared` are allowed, `../../passes/hooks/usePass` is not.
     */
    "no-deep-feature-import": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          deep: "Import the '{{feature}}' feature through its index.ts or shared.ts, not from a file inside it.",
        },
      },
      create(context) {
        const importingFeature = featureOf(context.filename);
        function check(node) {
          const source = node.source?.value;
          if (typeof source !== "string" || !source.startsWith(".")) {
            return;
          }
          const importedFeature = featureOf(
            path.resolve(path.dirname(context.filename), source),
          );
          if (
            importedFeature === null ||
            importedFeature.name === importingFeature?.name ||
            importedFeature.rest === "index" ||
            importedFeature.rest === "shared"
          ) {
            return;
          }
          context.report({
            node: node.source,
            messageId: "deep",
            data: { feature: importedFeature.name },
          });
        }
        return {
          ImportDeclaration: check,
          ExportNamedDeclaration: check,
          ExportAllDeclaration: check,
        };
      },
    },
    /**
     * Screens never call the API client: only hooks do. A screen may still
     * name the error class and the contract's types.
     */
    "no-api-client-in-screens": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          value:
            "A screen may not use '{{name}}' from @gatepass/api-client; call the API from a hook.",
        },
      },
      create(context) {
        return {
          ImportDeclaration(node) {
            if (
              node.source.value !== "@gatepass/api-client" ||
              node.importKind === "type"
            ) {
              return;
            }
            for (const specifier of node.specifiers) {
              const importedName =
                specifier.type === "ImportSpecifier"
                  ? specifier.imported.name
                  : "*";
              if (
                specifier.importKind === "type" ||
                API_CLIENT_NAMES_ALLOWED_IN_SCREENS.has(importedName) ||
                /_CODE$/.test(importedName)
              ) {
                continue;
              }
              context.report({
                node: specifier,
                messageId: "value",
                data: { name: importedName },
              });
            }
          },
        };
      },
    },
  },
};

/** The other apps of the workspace, by folder and by package name. */
function otherApps(...appNames) {
  return appNames.flatMap((appName) => [
    `**/apps/${appName}`,
    `**/apps/${appName}/**`,
  ]);
}

export const mobileAppRules = [
  {
    files: [
      "apps/tenant/**/*.{ts,tsx}",
      "apps/landlord/**/*.{ts,tsx}",
    ],
    rules: { "no-restricted-syntax": ["error", HEX_COLOUR, RAW_FONT_FAMILY] },
  },
  {
    // The shared components keep to the listed radii too (LND-102).
    files: ["packages/mobile-ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        HEX_COLOUR,
        RAW_FONT_FAMILY,
        UNLISTED_RADIUS,
      ],
    },
  },
  {
    files: ["apps/landlord/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        HEX_COLOUR,
        RAW_FONT_FAMILY,
        UNLISTED_RADIUS,
        ...LANDLORD_PRIVACY,
      ],
    },
  },
  {
    files: ["apps/tenant/src/**/*.{ts,tsx}", "apps/landlord/src/**/*.{ts,tsx}"],
    plugins: { "gatepass-mobile": gatepassMobilePlugin },
    rules: { "gatepass-mobile/no-deep-feature-import": "error" },
  },
  {
    files: [
      "apps/tenant/src/features/*/screens/**/*.{ts,tsx}",
      "apps/landlord/src/features/*/screens/**/*.{ts,tsx}",
    ],
    plugins: { "gatepass-mobile": gatepassMobilePlugin },
    rules: { "gatepass-mobile/no-api-client-in-screens": "error" },
  },
  {
    // An app never imports another app; shared code moves to a package first.
    files: ["apps/tenant/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: otherApps("landlord", "guard", "estate-web"),
              message: "The tenant app may not import another app.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["apps/landlord/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: otherApps("tenant", "guard", "estate-web"),
              message: "The landlord app may not import another app.",
            },
          ],
        },
      ],
    },
  },
  {
    // `model/` is pure TypeScript: no React, no React Native, no network.
    files: [
      "apps/tenant/src/features/*/model/**/*.{ts,tsx}",
      "apps/landlord/src/features/*/model/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: ["react", "react-native", "@tanstack/react-query"],
          patterns: [
            {
              group: otherApps("tenant", "landlord", "guard", "estate-web"),
              message: "An app may not import another app.",
            },
            {
              group: ["expo-*", "@react-navigation/*", "react-native-*"],
              message: "model/ is pure TypeScript.",
            },
          ],
        },
      ],
    },
  },
  {
    // The shared components know nothing about the API or navigation.
    files: ["packages/mobile-ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: ["@gatepass/api-client"],
          patterns: [{ group: ["@react-navigation/*"] }],
        },
      ],
    },
  },
];
