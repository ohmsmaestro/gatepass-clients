import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import reactHooks from "eslint-plugin-react-hooks";
import tseslint from "typescript-eslint";
import estateWebRules from "./apps/estate-web/eslint.rules.mjs";
import guardRules from "./apps/guard/eslint.rules.mjs";
import tenantRules from "./apps/tenant/eslint.rules.mjs";
import { mobileAppRules } from "./eslint.mobile-rules.mjs";

export default tseslint.config(
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.expo/**",
      "**/.turbo/**",
      "packages/api-client/src/generated/**",
      "**/*.cjs",
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    plugins: { "react-hooks": reactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "warn",
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": "warn",
      "id-length": [
        "error",
        { min: 2, properties: "never", exceptions: ["_"] },
      ],
      "id-denylist": [
        "error",
        "res",
        "req",
        "err",
        "evt",
        "cb",
        "ctx",
        "idx",
        "val",
        "tmp",
        "btn",
        "msg",
      ],
    },
  },
  {
    // Screens and components take colours, sizes and fonts from
    // @gatepass/tokens; raw hex colours are allowed only in the token package.
    files: ["apps/**/*.{ts,tsx}", "packages/mobile-ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        {
          selector: "Literal[value=/^#[0-9A-Fa-f]{3,8}$/]",
          message:
            "Take colours from @gatepass/tokens instead of a raw hex value.",
        },
      ],
    },
  },
  // Layering and privacy rules of the tenant and landlord apps
  // (ARCHITECTURE section 3 of each), then the rules each of the other two
  // apps keeps beside its own source.
  ...mobileAppRules,
  ...guardRules,
  ...tenantRules,
  ...estateWebRules,
  {
    // Node scripts: `process` and `console` are runtime globals.
    files: ["**/*.mjs"],
    rules: { "no-undef": "off" },
  },
  prettier,
);
