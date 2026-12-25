/**
 * Lint rules of the guard app (guard ARCHITECTURE sections 4 and 13;
 * GRD-101, GRD-103, GRD-109). An array of ESLint flat-config objects for
 * the root `eslint.config.mjs` to spread in after its own rules; `files`
 * globs are relative to the repository root. Core ESLint rules only.
 *
 * A later object replaces the options of the same rule for the files both
 * match, so every object below carries the complete list for its files.
 */
const SOURCE = "apps/guard/src";

/**
 * A top-level folder of `src` as it appears in a relative import. An entry
 * that ends in a lookahead (`app/(?!env$)`) names everything under a folder
 * but the exception, so it is not closed with a path separator.
 */
const relativeLayer = (layerPath) =>
  layerPath.endsWith(")")
    ? `^(\\.\\./)+${layerPath}`
    : `^(\\.\\./)+${layerPath}(/|$)`;

const LAYER_MESSAGE =
  "Layer boundary (guard ARCHITECTURE section 4): this layer may not import that one.";

function restrictedLayers(layerPaths, message = LAYER_MESSAGE) {
  return layerPaths.map((layerPath) => ({
    regex: relativeLayer(layerPath),
    message,
  }));
}

/** `app/env` is build configuration; the rest of `app` is the shell. */
const APP_SHELL = "app/(?!env$)";
/** Features take the navigation contract and the build configuration only. */
const FEATURE_APP_SHELL =
  "app/(?!env$|navigation/(routes|sheets|transitions)$)";
const NATIVE_DATABASE = {
  regex: "^@op-engineering/op-sqlite",
  message:
    "Only data/db opens the database; use a repository or a use-case in services.",
};

function importRule(patterns) {
  return { "no-restricted-imports": ["error", { patterns }] };
}

// ---------------------------------------------------------------------------
// no-restricted-syntax selectors
// ---------------------------------------------------------------------------
const RAW_HEX_COLOUR = {
  selector: "Literal[value=/^#[0-9A-Fa-f]{3,8}$/]",
  message: "Take colours from @gatepass/tokens instead of a raw hex value.",
};
const RAW_FONT_NAME = {
  selector: "Property[key.name='fontFamily'] > Literal",
  message: "Take font families from the theme (@gatepass/tokens), not a name.",
};
const RAW_FETCH = {
  selector: "CallExpression[callee.name='fetch']",
  message:
    "Only data/api knows HTTP (guard ARCHITECTURE section 4, rule 5): call guardApi.",
};
const COPY_MESSAGE =
  "Copy lives in src/i18n/en.ts (guard ARCHITECTURE section 4, rule 6): pass copy.* instead of a literal.";
/** Separators such as " · " between two pieces of copy are not copy. */
const JSX_TEXT = {
  selector: "JSXText[value=/[A-Za-z0-9]/]",
  message: COPY_MESSAGE,
};
const JSX_CHILD_STRING = {
  selector:
    ":matches(JSXElement, JSXFragment) > JSXExpressionContainer > :matches(Literal[value=/[A-Za-z]/], TemplateLiteral:has(TemplateElement[value.raw=/[A-Za-z]/]))",
  message: COPY_MESSAGE,
};
const JSX_COPY_ATTRIBUTE = {
  selector:
    "JSXAttribute[name.name=/^(label|title|subtitle|subLine|placeholder|message|heading|body|caption|hint|text|backLabel|wordmark|accessibilityLabel|accessibilityHint)$/] > :matches(Literal[value=/[A-Za-z]/], JSXExpressionContainer > Literal[value=/[A-Za-z]/], JSXExpressionContainer > TemplateLiteral:has(TemplateElement[value.raw=/[A-Za-z]/]))",
  message: COPY_MESSAGE,
};
const CONTRACT_TYPES_ONLY = {
  selector:
    "ImportDeclaration[source.value='@gatepass/api-client'][importKind!='type']",
  message:
    "domain is pure: only types may come from @gatepass/api-client (import type).",
};

const EVERYWHERE = [RAW_HEX_COLOUR, RAW_FONT_NAME];
const JSX_COPY = [JSX_TEXT, JSX_CHILD_STRING, JSX_COPY_ATTRIBUTE];

function syntaxRule(selectors) {
  return { "no-restricted-syntax": ["error", ...selectors] };
}

export default [
  // --- Tokens only, and HTTP only in data/api ------------------------------
  {
    files: ["apps/guard/**/*.{ts,tsx}"],
    rules: syntaxRule([...EVERYWHERE, RAW_FETCH]),
  },
  {
    files: [`${SOURCE}/data/api/**/*.{ts,tsx}`],
    rules: syntaxRule(EVERYWHERE),
  },
  {
    files: [`${SOURCE}/domain/**/*.{ts,tsx}`],
    rules: syntaxRule([...EVERYWHERE, RAW_FETCH, CONTRACT_TYPES_ONLY]),
  },
  // --- No literal copy in JSX (GRD-109) ------------------------------------
  {
    files: [
      `${SOURCE}/features/**/*.tsx`,
      `${SOURCE}/ui/**/*.tsx`,
      `${SOURCE}/app/**/*.tsx`,
      `${SOURCE}/services/**/*.tsx`,
    ],
    rules: syntaxRule([...EVERYWHERE, RAW_FETCH, ...JSX_COPY]),
  },

  // --- Layer boundaries (guard ARCHITECTURE section 4) ---------------------
  // 1. domain: pure TypeScript. Nothing but domain, @gatepass/core and the
  //    contract's types.
  {
    files: [`${SOURCE}/domain/**/*.{ts,tsx}`],
    rules: importRule([
      {
        regex: "^(?!\\.{1,2}/|@gatepass/core$|@gatepass/api-client$)",
        message:
          "domain imports nothing outside domain and @gatepass/core (guard ARCHITECTURE section 4, rule 1).",
      },
      ...restrictedLayers(
        [
          "app",
          "data",
          "features",
          "i18n",
          "lib",
          "navigation",
          "services",
          "state",
          "ui",
        ],
        "domain imports nothing outside domain and @gatepass/core (guard ARCHITECTURE section 4, rule 1).",
      ),
    ]),
  },
  // data: below services and the UI. Only data/api and data/realtime talk to
  // the platform; repositories and the database do not.
  {
    files: [
      `${SOURCE}/data/api/**/*.{ts,tsx}`,
      `${SOURCE}/data/realtime/**/*.{ts,tsx}`,
    ],
    rules: importRule([
      ...restrictedLayers([
        APP_SHELL,
        "features",
        "navigation",
        "services",
        "state",
        "ui",
      ]),
      NATIVE_DATABASE,
    ]),
  },
  {
    files: [`${SOURCE}/data/repositories/**/*.{ts,tsx}`],
    rules: importRule([
      ...restrictedLayers([
        APP_SHELL,
        "features",
        "navigation",
        "services",
        "state",
        "ui",
        "data/api",
        "data/realtime",
        "api",
        "realtime",
      ]),
      NATIVE_DATABASE,
    ]),
  },
  {
    files: [`${SOURCE}/data/db/**/*.{ts,tsx}`],
    rules: importRule(
      restrictedLayers([
        APP_SHELL,
        "features",
        "navigation",
        "services",
        "state",
        "ui",
        "data/api",
        "data/realtime",
        "api",
        "realtime",
      ]),
    ),
  },
  // state: caches of rows. Reads repositories and domain types only.
  {
    files: [`${SOURCE}/state/**/*.{ts,tsx}`],
    rules: importRule([
      ...restrictedLayers([
        "app",
        "features",
        "navigation",
        "services",
        "ui",
        "data/api",
        "data/db",
        "data/realtime",
      ]),
      NATIVE_DATABASE,
    ]),
  },
  // services: use-cases. Never reach up into screens or the app shell.
  {
    files: [`${SOURCE}/services/**/*.{ts,tsx}`],
    rules: importRule([
      ...restrictedLayers([APP_SHELL, "features", "navigation", "ui"]),
      NATIVE_DATABASE,
    ]),
  },
  // ui: guard-only components. Props in, no data, no services.
  {
    files: [`${SOURCE}/ui/**/*.{ts,tsx}`],
    rules: importRule([
      ...restrictedLayers([
        "app",
        "data",
        "features",
        "navigation",
        "services",
        "state",
      ]),
      NATIVE_DATABASE,
    ]),
  },
  // lib and i18n: leaves.
  {
    files: [`${SOURCE}/lib/**/*.{ts,tsx}`],
    rules: importRule([
      ...restrictedLayers([
        "app",
        "data",
        "features",
        "navigation",
        "services",
        "state",
        "ui",
      ]),
      NATIVE_DATABASE,
    ]),
  },
  {
    files: [`${SOURCE}/i18n/**/*.{ts,tsx}`],
    rules: importRule([
      ...restrictedLayers([
        "app",
        "data",
        "domain",
        "features",
        "lib",
        "navigation",
        "services",
        "state",
        "ui",
      ]),
      NATIVE_DATABASE,
    ]),
  },
  // features: from the app shell only the navigation contract; from data/db
  // only the live-query hook. Screens and components never touch SQL or
  // HTTP (rule 2): the view-model hooks of a feature may call data/api.
  {
    files: [`${SOURCE}/features/**/*.{ts,tsx}`],
    ignores: [`${SOURCE}/features/*/hooks/**`],
    rules: importRule([
      ...restrictedLayers([FEATURE_APP_SHELL]),
      ...restrictedLayers(
        ["data/db/(?!useLiveQuery$)", "data/api", "data/realtime"],
        "Screens never touch SQL or HTTP (guard ARCHITECTURE section 4, rule 2): go through a view-model hook, a repository or a service.",
      ),
      NATIVE_DATABASE,
    ]),
  },
  {
    files: [`${SOURCE}/features/*/hooks/**/*.{ts,tsx}`],
    rules: importRule([
      ...restrictedLayers([FEATURE_APP_SHELL]),
      ...restrictedLayers(
        ["data/db/(?!useLiveQuery$)", "data/realtime"],
        "A view-model hook reads through repositories, data/api and services, not the database handle.",
      ),
      NATIVE_DATABASE,
    ]),
  },
];
