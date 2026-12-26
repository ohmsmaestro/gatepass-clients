/**
 * Writes the open-source licence list the "Licences" screen shows
 * (TEN-209): every package the tenant app ships, found by following the
 * `dependencies` of `apps/tenant/package.json` through the installed
 * packages, with the version and the licence each one declares.
 *
 * Run at build time (`pnpm --filter tenant licences`; EAS runs it after
 * install through the `eas-build-post-install` script) and whenever a
 * dependency changes. The output is committed, so a local start works
 * without running it first.
 */
import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const applicationFolder = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const outputFile = path.join(
  applicationFolder,
  "src/features/privacy/model/licences.generated.json",
);

function readManifest(packageFolder) {
  return JSON.parse(
    readFileSync(path.join(packageFolder, "package.json"), "utf8"),
  );
}

/** The folder of an installed dependency, looked for the way Node resolves it. */
function findDependencyFolder(fromFolder, dependencyName) {
  let searchFolder = fromFolder;
  for (;;) {
    const candidateFolder = path.join(
      searchFolder,
      "node_modules",
      dependencyName,
    );
    if (existsSync(path.join(candidateFolder, "package.json"))) {
      return realpathSync(candidateFolder);
    }
    const parentFolder = path.dirname(searchFolder);
    if (parentFolder === searchFolder) {
      return null;
    }
    searchFolder = parentFolder;
  }
}

/** "MIT", "Apache-2.0", "(MIT OR Apache-2.0)"; older manifests use an object or a list. */
function licenceOf(manifest) {
  const declared = manifest.license ?? manifest.licenses;
  if (typeof declared === "string") {
    return declared;
  }
  if (Array.isArray(declared)) {
    return declared
      .map((entry) => (typeof entry === "string" ? entry : entry?.type))
      .filter(Boolean)
      .join(" OR ");
  }
  if (declared && typeof declared.type === "string") {
    return declared.type;
  }
  return "Unknown";
}

const packagesByKey = new Map();
const visitedFolders = new Set();
const foldersToVisit = [realpathSync(applicationFolder)];

while (foldersToVisit.length > 0) {
  const packageFolder = foldersToVisit.pop();
  if (visitedFolders.has(packageFolder)) {
    continue;
  }
  visitedFolders.add(packageFolder);
  const manifest = readManifest(packageFolder);
  // The app itself and the workspace packages are Gatepass's own code.
  if (manifest.private !== true && typeof manifest.name === "string") {
    packagesByKey.set(`${manifest.name}@${manifest.version}`, {
      name: manifest.name,
      version: String(manifest.version ?? ""),
      licence: licenceOf(manifest),
    });
  }
  const dependencyNames = Object.keys({
    ...manifest.dependencies,
    ...manifest.optionalDependencies,
  });
  for (const dependencyName of dependencyNames) {
    const dependencyFolder = findDependencyFolder(
      packageFolder,
      dependencyName,
    );
    // An optional dependency of another platform is not installed.
    if (dependencyFolder !== null) {
      foldersToVisit.push(dependencyFolder);
    }
  }
}

const packages = [...packagesByKey.values()].sort(
  (first, second) =>
    first.name.localeCompare(second.name, "en") ||
    first.version.localeCompare(second.version, "en", { numeric: true }),
);

writeFileSync(outputFile, `${JSON.stringify({ packages }, null, 2)}\n`);
console.log(
  `Wrote ${packages.length} packages to ${path.relative(applicationFolder, outputFile)}`,
);
