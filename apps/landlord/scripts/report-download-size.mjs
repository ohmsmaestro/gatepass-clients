/**
 * Download-size report of the landlord app (TICKETS LND-244: "App download
 * size and JS bundle size are reported per build and guarded in CI"). Run
 * from apps/landlord:
 *
 *   pnpm report:size                       exports Android and iOS, then reports
 *   pnpm report:size --export-dir <dir>    reports an export that exists already
 *   pnpm report:size --binary <file>       adds a store binary (.aab, .apk, .ipa)
 *   pnpm report:size --json <file>         also writes the figures as JSON
 *   pnpm report:size --markdown <file>     also writes the table (CI run summary)
 *
 * What it measures, per platform in the export (`npx expo export`):
 *
 *   - the JavaScript bundle (Hermes bytecode), as it is and gzipped;
 *   - the bundled assets (fonts, images), which are not compressed again;
 *   - what an over-the-air update downloads at most: the gzipped bundle
 *     plus every asset (a phone that already has an asset skips it).
 *
 * What it cannot measure from an export: the size of the store download.
 * That is the native binary, which needs a native build. Give the build's
 * file with `--binary` (EAS Build artifact, or a local `.apk`) and it is
 * reported against the download budget; without it the report says so. A
 * debug `.apk` is far larger than a store download and is marked as such.
 *
 * Budgets (exit 1 when one is broken). The uncompressed bundle and asset
 * budgets are the ones of scripts/check-mobile-bundle-size.mjs; the others
 * were set on 27 Dec 2026 from the first measured export with about a
 * sixth of room. Raise one on purpose, in this file.
 */
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const BYTES_PER_MEGABYTE = 1024 * 1024;

const BUDGETS_MEGABYTES = {
  /** Hermes bytecode as exported (the same budget as `check:bundle`). */
  javascript: 6,
  /** The bundle as it travels in an update. */
  javascriptGzipped: 2.5,
  /** All bundled assets of one platform. */
  assets: 2,
  /** Gzipped bundle plus all assets: the most one update downloads. */
  update: 4,
  /**
   * Store download of a release binary: the tenant app's limit (TEN-216),
   * taken for the landlord app too. The landlord PRD sets none.
   */
  storeDownload: 35,
};

const applicationRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

function argumentValue(name) {
  const position = process.argv.indexOf(name);
  return position >= 0 ? process.argv[position + 1] : undefined;
}

const megabytes = (byteCount) => byteCount / BYTES_PER_MEGABYTE;
const megabytesText = (byteCount) => `${megabytes(byteCount).toFixed(2)} MB`;

// ---- The export ----------------------------------------------------------

let exportFolder = argumentValue("--export-dir");
if (exportFolder === undefined) {
  exportFolder = mkdtempSync(path.join(os.tmpdir(), "landlord-size-"));
  console.log(`Exporting Android and iOS to ${exportFolder} …`);
  execFileSync(
    "npx",
    ["expo", "export", "--platform", "all", "--output-dir", exportFolder],
    {
      cwd: applicationRoot,
      stdio: ["ignore", "ignore", "inherit"],
      env: {
        ...process.env,
        APP_VARIANT: process.env.APP_VARIANT ?? "preview",
      },
    },
  );
}
exportFolder = path.resolve(exportFolder);
const metadataPath = path.join(exportFolder, "metadata.json");
if (!existsSync(metadataPath)) {
  console.error(
    `report-download-size: ${metadataPath} not found. Give the folder \`npx expo export\` wrote.`,
  );
  process.exit(1);
}
const fileMetadata =
  JSON.parse(readFileSync(metadataPath, "utf8")).fileMetadata ?? {};

const problems = [];
const platformReports = [];

for (const platformName of ["android", "ios"]) {
  const platformFiles = fileMetadata[platformName];
  if (platformFiles === undefined || typeof platformFiles.bundle !== "string") {
    continue;
  }
  const bundlePath = path.join(exportFolder, platformFiles.bundle);
  const bundleContent = readFileSync(bundlePath);
  const bundleBytes = bundleContent.length;
  const bundleGzippedBytes = gzipSync(bundleContent, { level: 9 }).length;
  const assets = (platformFiles.assets ?? [])
    .map((asset) => ({
      name: `${path.basename(asset.path)}.${asset.ext}`,
      bytes: statSync(path.join(exportFolder, asset.path)).size,
    }))
    .sort((first, second) => second.bytes - first.bytes);
  const assetBytes = assets.reduce((total, asset) => total + asset.bytes, 0);
  const updateBytes = bundleGzippedBytes + assetBytes;

  const measures = [
    ["JavaScript bundle", bundleBytes, BUDGETS_MEGABYTES.javascript],
    [
      "JavaScript bundle, gzipped",
      bundleGzippedBytes,
      BUDGETS_MEGABYTES.javascriptGzipped,
    ],
    [
      `Bundled assets (${assets.length} files)`,
      assetBytes,
      BUDGETS_MEGABYTES.assets,
    ],
    ["Over-the-air update, at most", updateBytes, BUDGETS_MEGABYTES.update],
  ];
  for (const [measureName, byteCount, budgetMegabytes] of measures) {
    if (megabytes(byteCount) > budgetMegabytes) {
      problems.push(
        `${platformName}: ${measureName} is ${megabytesText(byteCount)}, over the budget of ${budgetMegabytes} MB`,
      );
    }
  }
  platformReports.push({
    platform: platformName,
    bundleBytes,
    bundleGzippedBytes,
    assetBytes,
    assetCount: assets.length,
    updateBytes,
    largestAssets: assets.slice(0, 5),
    measures,
  });
}

if (platformReports.length === 0) {
  console.error(
    "report-download-size: the export holds no Android or iOS bundle.",
  );
  process.exit(1);
}

// ---- The store binary, when one is given ---------------------------------

const binaryPath = argumentValue("--binary");
let binaryReport = null;
if (binaryPath !== undefined) {
  const resolvedBinaryPath = path.resolve(binaryPath);
  if (!existsSync(resolvedBinaryPath)) {
    console.error(`report-download-size: ${resolvedBinaryPath} not found.`);
    process.exit(1);
  }
  const binaryBytes = statSync(resolvedBinaryPath).size;
  const isDebugBuild = /debug/i.test(path.basename(resolvedBinaryPath));
  binaryReport = {
    file: path.basename(resolvedBinaryPath),
    bytes: binaryBytes,
    isDebugBuild,
  };
  if (
    !isDebugBuild &&
    megabytes(binaryBytes) > BUDGETS_MEGABYTES.storeDownload
  ) {
    problems.push(
      `${binaryReport.file} is ${megabytesText(binaryBytes)}, over the download budget of ${BUDGETS_MEGABYTES.storeDownload} MB`,
    );
  }
}

// ---- The report ------------------------------------------------------------

const tableLines = [
  "| Platform | Measure | Size | Budget | |",
  "|---|---|---|---|---|",
];
for (const platformReport of platformReports) {
  for (const [
    measureName,
    byteCount,
    budgetMegabytes,
  ] of platformReport.measures) {
    tableLines.push(
      `| ${platformReport.platform} | ${measureName} | ${megabytesText(byteCount)} | ${budgetMegabytes} MB | ${megabytes(byteCount) > budgetMegabytes ? "OVER" : "ok"} |`,
    );
  }
}
if (binaryReport === null) {
  tableLines.push(
    `| store | Download size | not measured: needs a native build (\`--binary\`) | ${BUDGETS_MEGABYTES.storeDownload} MB | — |`,
  );
} else {
  tableLines.push(
    `| store | ${binaryReport.file}${binaryReport.isDebugBuild ? " (debug build: not a store size, not budgeted)" : ""} | ${megabytesText(binaryReport.bytes)} | ${BUDGETS_MEGABYTES.storeDownload} MB | ${binaryReport.isDebugBuild ? "—" : megabytes(binaryReport.bytes) > BUDGETS_MEGABYTES.storeDownload ? "OVER" : "ok"} |`,
  );
}

console.log(`\nLandlord app size report (${exportFolder})\n`);
console.log(tableLines.join("\n"));
for (const platformReport of platformReports) {
  console.log(`\nLargest assets, ${platformReport.platform}:`);
  for (const asset of platformReport.largestAssets) {
    console.log(`  ${megabytesText(asset.bytes).padStart(9)}  ${asset.name}`);
  }
}
if (problems.length > 0) {
  console.log("\nOver budget:");
  for (const problem of problems) {
    console.log(`  - ${problem}`);
  }
}

const jsonPath = argumentValue("--json");
if (jsonPath !== undefined) {
  writeFileSync(
    path.resolve(jsonPath),
    `${JSON.stringify(
      {
        budgetsMegabytes: BUDGETS_MEGABYTES,
        platforms: platformReports.map((platformReport) => ({
          platform: platformReport.platform,
          bundleBytes: platformReport.bundleBytes,
          bundleGzippedBytes: platformReport.bundleGzippedBytes,
          assetBytes: platformReport.assetBytes,
          assetCount: platformReport.assetCount,
          updateBytes: platformReport.updateBytes,
          largestAssets: platformReport.largestAssets,
        })),
        binary: binaryReport,
        problems,
      },
      null,
      2,
    )}\n`,
  );
}
const markdownPath = argumentValue("--markdown");
if (markdownPath !== undefined) {
  writeFileSync(
    path.resolve(markdownPath),
    `### Landlord app size\n\n${tableLines.join("\n")}\n`,
  );
}

process.exit(problems.length === 0 ? 0 : 1);
