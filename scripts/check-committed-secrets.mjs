// Fails when a tracked file looks like it holds a key or a token. Secrets
// live in EAS and in the CI secret store, never in the repository
// (tenant TEN-117, landlord LND-119, guard ARCHITECTURE section 16).
//
//   pnpm check:secrets

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repositoryDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

/**
 * File names that must never be tracked, whatever they contain. The
 * per-mode files of the console (`.env.development`, `.env.production`)
 * and `.env.example` hold public build settings only and are scanned like
 * any other file.
 */
const FORBIDDEN_FILE_PATTERNS = [
  /(^|\/)\.env$/,
  /(^|\/)\.env(\.[\w-]+)?\.local$/,
  /\.(jks|keystore|p8|p12|pem|key|mobileprovision)$/,
  /(^|\/)google-services\.json$/,
  /(^|\/)GoogleService-Info\.plist$/,
  /(^|\/)credentials\.json$/,
];

/** Shapes of real credentials. Each is specific enough not to match source code. */
const SECRET_PATTERNS = [
  { name: "private key block", pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: "AWS access key id", pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "Google API key", pattern: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: "GitHub token", pattern: /\bgh[pousr]_[0-9A-Za-z]{36,}\b/ },
  { name: "Expo access token", pattern: /\bexpo_[0-9A-Za-z_-]{30,}\b/ },
  { name: "Paystack secret key", pattern: /\bsk_(live|test)_[0-9a-z]{30,}\b/ },
  { name: "Slack token", pattern: /\bxox[baprs]-[0-9A-Za-z-]{20,}\b/ },
  {
    name: "Sentry auth token",
    pattern: /\bsntrys_[0-9A-Za-z_=-]{40,}\b/,
  },
  {
    name: "JSON web token",
    pattern:
      /\beyJ[0-9A-Za-z_-]{20,}\.eyJ[0-9A-Za-z_-]{20,}\.[0-9A-Za-z_-]{20,}\b/,
  },
];

const SKIPPED_FILES =
  /(^pnpm-lock\.yaml$)|\.(png|jpg|jpeg|webp|gif|ttf|otf|woff2?|ico|pdf)$/;

const listing = spawnSync("git", ["ls-files", "-z"], {
  cwd: repositoryDirectory,
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});
if (listing.status !== 0) {
  console.error("git ls-files failed; run this inside the repository.");
  process.exit(1);
}

const findings = [];
for (const trackedFile of listing.stdout.split("\0").filter(Boolean)) {
  if (FORBIDDEN_FILE_PATTERNS.some((pattern) => pattern.test(trackedFile))) {
    findings.push(`${trackedFile}: this kind of file may not be committed`);
    continue;
  }
  if (SKIPPED_FILES.test(trackedFile)) {
    continue;
  }
  let fileText;
  try {
    fileText = readFileSync(
      path.join(repositoryDirectory, trackedFile),
      "utf8",
    );
  } catch {
    // Deleted in the working tree.
    continue;
  }
  fileText.split("\n").forEach((lineText, lineIndex) => {
    for (const { name, pattern } of SECRET_PATTERNS) {
      if (pattern.test(lineText)) {
        findings.push(`${trackedFile}:${lineIndex + 1}: looks like a ${name}`);
      }
    }
  });
}

if (findings.length > 0) {
  console.error(
    ["Possible secrets in tracked files:", ...findings, ""].join("\n"),
  );
  process.exit(1);
}
console.log("No committed secrets found.");
