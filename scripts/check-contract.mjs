// Contract-diff check: fails when the committed API types
// (packages/api-client/src/generated/schema.d.ts) are not what the platform
// contract generates. Nothing in the repository is changed.
//
//   pnpm check:contract
//   pnpm check:contract -- --input <path-or-url>
//
// Without --input the contract is read from GATEPASS_CONTRACT, else from
// the sibling checkout ../gatepass-api/api-contract/openapi/gatepass-v1.yaml.

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repositoryDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const packageDirectory = path.join(repositoryDirectory, "packages/api-client");
const committedSchemaPath = path.join(
  packageDirectory,
  "src/generated/schema.d.ts",
);

function readContractLocation() {
  const inputFlagIndex = process.argv.indexOf("--input");
  const requestedLocation =
    inputFlagIndex === -1
      ? process.env.GATEPASS_CONTRACT
      : process.argv[inputFlagIndex + 1];
  if (!requestedLocation) {
    return path.resolve(
      repositoryDirectory,
      "../gatepass-api/api-contract/openapi/gatepass-v1.yaml",
    );
  }
  return /^https?:\/\//.test(requestedLocation)
    ? requestedLocation
    : path.resolve(process.cwd(), requestedLocation);
}

const contractLocation = readContractLocation();
if (!/^https?:\/\//.test(contractLocation) && !existsSync(contractLocation)) {
  console.error(`OpenAPI bundle not found: ${contractLocation}`);
  process.exit(1);
}

const workDirectory = mkdtempSync(path.join(tmpdir(), "gatepass-contract-"));
const generatedSchemaPath = path.join(workDirectory, "schema.d.ts");

try {
  const generation = spawnSync(
    "pnpm",
    [
      "exec",
      "openapi-typescript",
      contractLocation,
      "--output",
      generatedSchemaPath,
    ],
    { cwd: packageDirectory, stdio: ["ignore", "ignore", "inherit"] },
  );
  if (generation.status !== 0) {
    console.error("The contract could not be turned into types.");
    process.exit(generation.status ?? 1);
  }

  const committedLines = readFileSync(committedSchemaPath, "utf8").split("\n");
  const generatedLines = readFileSync(generatedSchemaPath, "utf8").split("\n");
  const firstDifferentLine = generatedLines.findIndex(
    (generatedLine, lineIndex) => generatedLine !== committedLines[lineIndex],
  );
  if (
    firstDifferentLine === -1 &&
    generatedLines.length === committedLines.length
  ) {
    console.log("API types match the contract.");
  } else {
    const lineNumber =
      firstDifferentLine === -1
        ? Math.min(generatedLines.length, committedLines.length) + 1
        : firstDifferentLine + 1;
    console.error(
      [
        "The committed API types do not match the contract.",
        `First difference at line ${lineNumber} of schema.d.ts:`,
        `  contract : ${generatedLines[lineNumber - 1] ?? "(end of file)"}`,
        `  committed: ${committedLines[lineNumber - 1] ?? "(end of file)"}`,
        "",
        "Run `pnpm generate:api`, fix what no longer compiles and commit the result.",
      ].join("\n"),
    );
    process.exitCode = 1;
  }
} finally {
  rmSync(workDirectory, { recursive: true, force: true });
}
