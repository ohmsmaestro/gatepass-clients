/**
 * Bundle-size budget of a mobile app's Android export (TEN-216, LND-244,
 * guard). Run after `npx expo export --platform android`:
 *
 *   pnpm --filter tenant check:bundle [export-folder]
 *
 * The export folder defaults to `dist` in the app (where `expo export`
 * writes without `--output-dir`).
 *
 * Budgets, uncompressed, per app:
 *   - the JavaScript bundle (Hermes bytecode, `.hbc`);
 *   - all bundled assets together (fonts, images, sounds);
 *   - one bundled image (PNG, JPEG, WebP, GIF): 150 KB, the image limit
 *     of TEN-216.
 *
 * The bundle budgets were set on 26 Dec 2026 from the measured exports
 * (tenant 5.95 MB, landlord 4.84 MB, guard 4.26 MB; assets 1.07 MB each) with
 * room to grow of about a sixth; raise one on purpose, in this file, when
 * a feature needs it.
 *
 * What this does not measure: the download size of the store binary
 * (TEN-216: Android ≤ 35 MB). That needs a native build, which CI does
 * not make.
 *
 * Exits with 1 and names what is over when a budget is broken. It reads
 * the exported files only: nothing is installed, bundled or sent anywhere.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const BYTES_PER_KILOBYTE = 1024;
const BYTES_PER_MEGABYTE = 1024 * 1024;
const IMAGE_BUDGET_KILOBYTES = 150;
const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif"]);

const BUDGETS_MEGABYTES = {
  tenant: { javascript: 7, assets: 2 },
  landlord: { javascript: 6, assets: 2 },
  guard: { javascript: 5.5, assets: 2 },
};

const [applicationName, exportFolderArgument] = process.argv.slice(2);
const budget = BUDGETS_MEGABYTES[applicationName];
if (budget === undefined) {
  console.error(
    `check-mobile-bundle-size: name the app (${Object.keys(BUDGETS_MEGABYTES).join(", ")}).`,
  );
  process.exit(1);
}

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const exportFolder = path.resolve(
  exportFolderArgument ??
    path.join(repositoryRoot, "apps", applicationName, "dist"),
);
const metadataPath = path.join(exportFolder, "metadata.json");

if (!existsSync(metadataPath)) {
  console.error(
    `check-mobile-bundle-size: ${metadataPath} not found. Run \`npx expo export --platform android\` in apps/${applicationName} first.`,
  );
  process.exit(1);
}

const androidFiles = JSON.parse(readFileSync(metadataPath, "utf8")).fileMetadata
  ?.android;
if (androidFiles === undefined || typeof androidFiles.bundle !== "string") {
  console.error(
    "check-mobile-bundle-size: the export holds no Android bundle; the check cannot run.",
  );
  process.exit(1);
}

function megabytesText(byteCount) {
  return `${(byteCount / BYTES_PER_MEGABYTE).toFixed(2)} MB`;
}

const bundleBytes = statSync(path.join(exportFolder, androidFiles.bundle)).size;
const assets = (androidFiles.assets ?? []).map((asset) => ({
  path: asset.path,
  extension: String(asset.ext).toLowerCase(),
  bytes: statSync(path.join(exportFolder, asset.path)).size,
}));
const assetBytes = assets.reduce(
  (totalBytes, asset) => totalBytes + asset.bytes,
  0,
);
const oversizedImages = assets.filter(
  (asset) =>
    IMAGE_EXTENSIONS.has(asset.extension) &&
    asset.bytes > IMAGE_BUDGET_KILOBYTES * BYTES_PER_KILOBYTE,
);

const problems = [];
if (bundleBytes > budget.javascript * BYTES_PER_MEGABYTE) {
  problems.push(
    `The JavaScript bundle is ${megabytesText(bundleBytes)}; the budget is ${budget.javascript} MB.`,
  );
}
if (assetBytes > budget.assets * BYTES_PER_MEGABYTE) {
  problems.push(
    `The bundled assets are ${megabytesText(assetBytes)}; the budget is ${budget.assets} MB.`,
  );
}
for (const oversizedImage of oversizedImages) {
  problems.push(
    `The image ${oversizedImage.path}.${oversizedImage.extension} is ${(oversizedImage.bytes / BYTES_PER_KILOBYTE).toFixed(0)} KB; the budget for one image is ${IMAGE_BUDGET_KILOBYTES} KB.`,
  );
}

console.log(`${applicationName} Android export (${exportFolder})`);
console.log(
  `JavaScript bundle: ${megabytesText(bundleBytes)} of ${budget.javascript} MB`,
);
console.log(
  `Bundled assets:    ${megabytesText(assetBytes)} of ${budget.assets} MB (${assets.length} files, largest image within ${IMAGE_BUDGET_KILOBYTES} KB)`,
);

if (problems.length > 0) {
  console.error("\nBundle-size budget broken:");
  for (const problem of problems) {
    console.error(`  - ${problem}`);
  }
  process.exit(1);
}
console.log("\nBundle-size budget met.");
