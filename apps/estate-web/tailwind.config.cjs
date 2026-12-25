// The theme (colours, type scale, radii, spacing, shadows, easing) lives in
// the @gatepass/tokens preset so the console and the mobile apps share one
// source. Add a console-only token to the preset, not here.
const gatepassPreset = require("@gatepass/tokens/tailwind");

/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [gatepassPreset.default ?? gatepassPreset],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
};
