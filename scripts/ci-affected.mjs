// Which workspace packages a change touches, for the CI workflow (GRD-102).
// Nothing in the repository is changed.
//
//   node scripts/ci-affected.mjs           the packages changed against the base
//   node scripts/ci-affected.mjs --all     every package (pushes to main)
//
// The list comes from Turborepo (`turbo ls --affected`): a package is
// affected when its own files changed or a workspace package it depends on
// did, so a change in packages/mobile-ui lists the three mobile apps. The
// base is TURBO_SCM_BASE (the workflow sets it to the pull request's base
// branch). A change to a file every package is built with (the workflow,
// the root scripts, the lint and TypeScript base settings) counts as a
// change to all of them.
//
// Prints `name=value` lines in the format of $GITHUB_OUTPUT:
//   mobile_apps  JSON array of the affected mobile apps, e.g. ["guard"]
//   console      "true" when apps/estate-web is affected
//   packages     JSON array of every affected package name

import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repositoryDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const MOBILE_APPS = ["tenant", "landlord", "guard"];
const CONSOLE_APP = "estate-web";
/** Root files that every package is checked or built with. */
const SHARED_FILE_PATTERN =
  /^(\.github\/|scripts\/|eslint[^/]*$|tsconfig\.base\.json$|turbo\.json$|package\.json$|pnpm-workspace\.yaml$)/;

function run(command, commandArguments) {
  const result = spawnSync(command, commandArguments, {
    cwd: repositoryDirectory,
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(
      `${command} ${commandArguments.join(" ")} failed: ${result.stderr}`,
    );
  }
  return result.stdout;
}

function listPackages(isAffectedOnly) {
  const listing = run("pnpm", [
    "exec",
    "turbo",
    "ls",
    ...(isAffectedOnly ? ["--affected"] : []),
    "--output=json",
  ]);
  // Turborepo prints a banner line before the JSON document.
  const document = JSON.parse(listing.slice(listing.indexOf("{")));
  return document.packages.items.map((item) => item.name);
}

function hasSharedFileChange() {
  const baseReference = process.env.TURBO_SCM_BASE;
  if (!baseReference) {
    return false;
  }
  return run("git", ["diff", "--name-only", `${baseReference}...HEAD`])
    .split("\n")
    .some((changedPath) => SHARED_FILE_PATTERN.test(changedPath));
}

const isEverything = process.argv.includes("--all") || hasSharedFileChange();
const packageNames = listPackages(!isEverything);

const outputLines = [
  `mobile_apps=${JSON.stringify(
    MOBILE_APPS.filter((appName) => packageNames.includes(appName)),
  )}`,
  `console=${packageNames.includes(CONSOLE_APP)}`,
  `packages=${JSON.stringify(packageNames)}`,
];
process.stdout.write(`${outputLines.join("\n")}\n`);
