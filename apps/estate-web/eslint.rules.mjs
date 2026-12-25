/**
 * Lint rules of the estate console (apps/estate-web), imported into the
 * root `eslint.config.mjs`:
 *
 *   import estateWebRules from "./apps/estate-web/eslint.rules.mjs";
 *   export default tseslint.config(..., ...estateWebRules, prettier);
 *
 * Every rule is a small local rule in the `gatepass-estate` plugin below,
 * so nothing here replaces a core rule the root config already sets for
 * the apps (`no-restricted-syntax` carries the raw-hex warning there) and
 * no lint package is added. `files` globs are relative to the repo root.
 */

const SOURCE_FILES = ["apps/estate-web/src/**/*.{ts,tsx}"];

/** `use-fetcher.ts`, `sign-in.tsx`, `vite-env.d.ts`. */
const KEBAB_CASE_FILE_NAME = /^[a-z0-9]+(-[a-z0-9]+)*(\.d)?\.(ts|tsx)$/;

/**
 * Property names that would put personal data into an analytics event
 * (estate SYSTEM_DESIGN 14.3: no names, phones, plates, codes, amounts or
 * free text). `code` on its own is an error code and is allowed.
 */
const PERSONAL_DATA_PROPERTY =
  /^(name|firstName|lastName|fullName|displayName|userName|email|phone|phoneNumber|plate|plateNumber|passCode|setupCode|otp|pin|password|token|amount|amountKobo|address|note|notes|message|body|text|query|search|userId|estateId|unitLabel)$/;

function fileNameOf(context) {
  const filePath = context.filename ?? context.getFilename();
  return filePath.split(/[\\/]/).pop() ?? "";
}

function propertyNameOf(property) {
  if (property.type !== "Property") {
    return null;
  }
  if (property.key.type === "Identifier" && !property.computed) {
    return property.key.name;
  }
  return property.key.type === "Literal" ? String(property.key.value) : null;
}

const gatepassEstatePlugin = {
  meta: { name: "gatepass-estate" },
  rules: {
    /** ARCHITECTURE section 3: kebab-case file names (EST-001). */
    "kebab-case-filename": {
      meta: {
        type: "suggestion",
        schema: [],
        messages: {
          notKebabCase:
            "File name '{{fileName}}' is not kebab-case (use-fetcher.ts, sign-in.tsx).",
        },
      },
      create(context) {
        return {
          Program(programNode) {
            const fileName = fileNameOf(context);
            if (!KEBAB_CASE_FILE_NAME.test(fileName)) {
              context.report({
                node: programNode,
                messageId: "notKebabCase",
                data: { fileName },
              });
            }
          },
        };
      },
    },

    /**
     * ARCHITECTURE section 3, layering: only `src/api` talks to axios;
     * everything above it calls an endpoint function and gets
     * `[data, error]`.
     */
    "no-axios-outside-api": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          axiosOutsideApi:
            "Import axios only inside src/api. Call an endpoint function from src/api/<domain>.ts instead.",
        },
      },
      create(context) {
        return {
          ImportDeclaration(importNode) {
            const importedModule = importNode.source.value;
            if (
              importedModule === "axios" ||
              (typeof importedModule === "string" &&
                importedModule.startsWith("axios/"))
            ) {
              context.report({
                node: importNode,
                messageId: "axiosOutsideApi",
              });
            }
          },
        };
      },
    },

    /**
     * ARCHITECTURE section 3, layering: pages and components take the
     * address from the router hooks (`useLocation`, `useSearchParams`,
     * `useNavigate`), not from `window.location`. Reloading the window
     * (`window.location.reload()`) is the one thing the router cannot do.
     */
    "no-window-location": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          windowLocation:
            "Use the router hooks (useLocation, useSearchParams, useNavigate) instead of window.location.",
        },
      },
      create(context) {
        return {
          MemberExpression(memberNode) {
            const isWindowLocation =
              memberNode.object.type === "Identifier" &&
              memberNode.object.name === "window" &&
              !memberNode.computed &&
              memberNode.property.type === "Identifier" &&
              memberNode.property.name === "location";
            if (!isWindowLocation) {
              return;
            }
            const parentNode = memberNode.parent;
            const isReload =
              parentNode?.type === "MemberExpression" &&
              parentNode.object === memberNode &&
              parentNode.property.type === "Identifier" &&
              parentNode.property.name === "reload";
            if (!isReload) {
              context.report({ node: memberNode, messageId: "windowLocation" });
            }
          },
        };
      },
    },

    /** EST-021: analytics events never carry personal data. */
    "no-personal-data-in-track": {
      meta: {
        type: "problem",
        schema: [],
        messages: {
          personalData:
            "Analytics property '{{propertyName}}' may carry personal data. Send a count, a flag or an enum value instead.",
        },
      },
      create(context) {
        return {
          CallExpression(callNode) {
            if (
              callNode.callee.type !== "Identifier" ||
              callNode.callee.name !== "track"
            ) {
              return;
            }
            const propertiesNode = callNode.arguments[1];
            if (propertiesNode?.type !== "ObjectExpression") {
              return;
            }
            for (const property of propertiesNode.properties) {
              const propertyName = propertyNameOf(property);
              if (propertyName && PERSONAL_DATA_PROPERTY.test(propertyName)) {
                context.report({
                  node: property,
                  messageId: "personalData",
                  data: { propertyName },
                });
              }
            }
          },
        };
      },
    },
  },
};

export default [
  {
    files: SOURCE_FILES,
    plugins: { "gatepass-estate": gatepassEstatePlugin },
    rules: {
      "gatepass-estate/kebab-case-filename": "error",
      "gatepass-estate/no-personal-data-in-track": "error",
    },
  },
  {
    files: SOURCE_FILES,
    ignores: ["apps/estate-web/src/api/**"],
    plugins: { "gatepass-estate": gatepassEstatePlugin },
    rules: {
      "gatepass-estate/no-axios-outside-api": "error",
    },
  },
  {
    files: [
      "apps/estate-web/src/components/**/*.{ts,tsx}",
      "apps/estate-web/src/routes/**/*.{ts,tsx}",
    ],
    plugins: { "gatepass-estate": gatepassEstatePlugin },
    rules: {
      "gatepass-estate/no-window-location": "error",
    },
  },
];
