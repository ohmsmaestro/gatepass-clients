import react from "@vitejs/plugin-react";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type HtmlTagDescriptor, type Plugin } from "vite";

const projectDirectory = path.dirname(fileURLToPath(import.meta.url));

/**
 * The Latin files of the two self-hosted variable fonts (EST-002). The
 * fontsource packages ship one file per script; a page in English draws
 * only with these two, so they are the ones worth fetching early.
 */
const PRELOADED_FONT_PATTERN =
  /(manrope|space-grotesk)-latin-wght-normal-[\w-]+\.woff2$/;

/**
 * Adds `<link rel="preload" as="font">` for the Latin Manrope and Space
 * Grotesk files to the built `index.html`. Vite names the files by their
 * content hash, so the links are written after the bundle is known.
 * Without it the browser asks for a font only once the stylesheet has
 * been read and text is laid out.
 */
function preloadFonts(): Plugin {
  return {
    name: "gatepass-preload-fonts",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(_html, context) {
        const fontTags: HtmlTagDescriptor[] = Object.keys(context.bundle ?? {})
          .filter((fileName) => PRELOADED_FONT_PATTERN.test(fileName))
          .sort()
          .map((fileName) => ({
            tag: "link",
            attrs: {
              rel: "preload",
              as: "font",
              type: "font/woff2",
              href: `/${fileName}`,
              // Fonts are always fetched in CORS mode, even same-origin.
              crossorigin: "",
            },
            injectTo: "head",
          }));
        return fontTags;
      },
    },
  };
}

export default defineConfig({
  plugins: [react(), preloadFonts()],
  resolve: {
    alias: {
      "@": path.resolve(projectDirectory, "src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ["react", "react-dom", "react-router-dom"],
          forms: ["formik", "yup"],
        },
      },
    },
  },
});
