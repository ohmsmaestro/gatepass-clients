/**
 * Lint rules the tenant app keeps beside its own source (TEN-120): the
 * accessibility rules of `eslint-plugin-react-native-a11y`. An array of
 * ESLint flat-config objects for the root `eslint.config.mjs` to spread
 * in; `files` globs are relative to the repository root.
 *
 * The plugin is a dependency of the tenant app only, so it is imported
 * here and not in the root configuration.
 */
import reactNativeAccessibility from "eslint-plugin-react-native-a11y";

const SEVERITY = "error";

export default [
  {
    files: ["apps/tenant/src/**/*.tsx"],
    plugins: { "react-native-a11y": reactNativeAccessibility },
    rules: {
      "react-native-a11y/has-accessibility-hint": "off",
      "react-native-a11y/has-accessibility-props": SEVERITY,
      "react-native-a11y/has-valid-accessibility-actions": SEVERITY,
      "react-native-a11y/has-valid-accessibility-component-type": SEVERITY,
      "react-native-a11y/has-valid-accessibility-descriptors": SEVERITY,
      "react-native-a11y/has-valid-accessibility-ignores-invert-colors":
        SEVERITY,
      "react-native-a11y/has-valid-accessibility-live-region": SEVERITY,
      "react-native-a11y/has-valid-accessibility-role": SEVERITY,
      "react-native-a11y/has-valid-accessibility-state": SEVERITY,
      "react-native-a11y/has-valid-accessibility-states": SEVERITY,
      "react-native-a11y/has-valid-accessibility-traits": SEVERITY,
      "react-native-a11y/has-valid-accessibility-value": SEVERITY,
      "react-native-a11y/has-valid-important-for-accessibility": SEVERITY,
      "react-native-a11y/no-nested-touchables": SEVERITY,
    },
  },
];
