/**
 * Bundle-size budget of the estate console (EST-022, estate SYSTEM_DESIGN
 * 14.4). Run after `vite build`:
 *
 *   pnpm --filter estate-web check:bundle
 *
 * Budgets, gzip:
 *   - initial JavaScript ≤ 250 KB: the entry script of `dist/index.html`
 *     and every chunk it preloads (`<link rel="modulepreload">`);
 *   - every other JavaScript chunk (a lazy route or overlay) ≤ 80 KB;
 *   - all CSS ≤ 40 KB.
 *
 * Exits with 1 and names what is over when a budget is broken. It reads
 * the built files only: nothing is installed, bundled or sent anywhere.
 */
import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const BYTES_PER_KILOBYTE = 1024;
const INITIAL_JAVASCRIPT_BUDGET_KILOBYTES = 250;
const ROUTE_CHUNK_BUDGET_KILOBYTES = 80;
const STYLESHEET_BUDGET_KILOBYTES = 40;
/** How many of the largest lazy chunks the report lists. */
const LARGEST_CHUNKS_LISTED = 5;

const appDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const distDirectory = path.join(appDirectory, "dist");
const assetsDirectory = path.join(distDirectory, "assets");
const indexHtmlPath = path.join(distDirectory, "index.html");

function gzipKilobytesOf(filePath) {
  return gzipSync(readFileSync(filePath)).length / BYTES_PER_KILOBYTE;
}

function formatKilobytes(kilobytes) {
  return `${kilobytes.toFixed(1)} KB`;
}

if (!existsSync(indexHtmlPath) || !existsSync(assetsDirectory)) {
  console.error(
    "check-bundle-size: dist/ not found. Run `pnpm --filter estate-web build` first.",
  );
  process.exit(1);
}

const indexHtml = readFileSync(indexHtmlPath, "utf8");

/** File names under dist/assets that the page loads before anything runs. */
const initialScriptNames = new Set();
const entryScriptPattern =
  /<script\b[^>]*\bsrc="\/?assets\/([^"]+\.js)"[^>]*>/g;
const modulePreloadPattern =
  /<link\b[^>]*\brel="modulepreload"[^>]*\bhref="\/?assets\/([^"]+\.js)"[^>]*>/g;
for (const scriptMatch of indexHtml.matchAll(entryScriptPattern)) {
  initialScriptNames.add(scriptMatch[1]);
}
for (const preloadMatch of indexHtml.matchAll(modulePreloadPattern)) {
  initialScriptNames.add(preloadMatch[1]);
}

if (initialScriptNames.size === 0) {
  console.error(
    "check-bundle-size: no entry script found in dist/index.html; the check cannot run.",
  );
  process.exit(1);
}

const assetNames = readdirSync(assetsDirectory);
const scriptSizes = assetNames
  .filter((assetName) => assetName.endsWith(".js"))
  .map((assetName) => ({
    name: assetName,
    kilobytes: gzipKilobytesOf(path.join(assetsDirectory, assetName)),
    isInitial: initialScriptNames.has(assetName),
  }));
const stylesheetKilobytes = assetNames
  .filter((assetName) => assetName.endsWith(".css"))
  .reduce(
    (totalKilobytes, assetName) =>
      totalKilobytes + gzipKilobytesOf(path.join(assetsDirectory, assetName)),
    0,
  );

const initialKilobytes = scriptSizes
  .filter((scriptSize) => scriptSize.isInitial)
  .reduce(
    (totalKilobytes, scriptSize) => totalKilobytes + scriptSize.kilobytes,
    0,
  );
const lazyChunks = scriptSizes
  .filter((scriptSize) => !scriptSize.isInitial)
  .sort(
    (firstChunk, secondChunk) => secondChunk.kilobytes - firstChunk.kilobytes,
  );
const oversizedChunks = lazyChunks.filter(
  (lazyChunk) => lazyChunk.kilobytes > ROUTE_CHUNK_BUDGET_KILOBYTES,
);

const problems = [];
if (initialKilobytes > INITIAL_JAVASCRIPT_BUDGET_KILOBYTES) {
  problems.push(
    `Initial JavaScript is ${formatKilobytes(initialKilobytes)} gzip; the budget is ${INITIAL_JAVASCRIPT_BUDGET_KILOBYTES} KB.`,
  );
}
for (const oversizedChunk of oversizedChunks) {
  problems.push(
    `Chunk ${oversizedChunk.name} is ${formatKilobytes(oversizedChunk.kilobytes)} gzip; the budget for a lazy chunk is ${ROUTE_CHUNK_BUDGET_KILOBYTES} KB.`,
  );
}
if (stylesheetKilobytes > STYLESHEET_BUDGET_KILOBYTES) {
  problems.push(
    `CSS is ${formatKilobytes(stylesheetKilobytes)} gzip; the budget is ${STYLESHEET_BUDGET_KILOBYTES} KB.`,
  );
}

console.log(
  `Initial JavaScript: ${formatKilobytes(initialKilobytes)} gzip of ${INITIAL_JAVASCRIPT_BUDGET_KILOBYTES} KB (${initialScriptNames.size} files)`,
);
console.log(
  `CSS:                ${formatKilobytes(stylesheetKilobytes)} gzip of ${STYLESHEET_BUDGET_KILOBYTES} KB`,
);
console.log(
  `Lazy chunks:        ${lazyChunks.length}, each within ${ROUTE_CHUNK_BUDGET_KILOBYTES} KB gzip. Largest:`,
);
for (const lazyChunk of lazyChunks.slice(0, LARGEST_CHUNKS_LISTED)) {
  console.log(
    `  ${formatKilobytes(lazyChunk.kilobytes).padStart(9)}  ${lazyChunk.name}`,
  );
}

if (problems.length > 0) {
  console.error("\nBundle-size budget broken:");
  for (const problem of problems) {
    console.error(`  - ${problem}`);
  }
  process.exit(1);
}
console.log("\nBundle-size budget met.");
