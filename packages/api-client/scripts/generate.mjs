// Generates src/generated/schema.d.ts from the bundled platform contract.
//
//   pnpm --filter @gatepass/api-client generate
//   pnpm --filter @gatepass/api-client generate -- --input <path-or-url>
//
// The contract is authored as part files in
// gatepass-api/api-contract/openapi/parts and bundled to gatepass-v1.yaml.
// When the bundle is missing the committed schema is left untouched.

import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const packageDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const DEFAULT_CONTRACT_PATH = path.resolve(
  packageDirectory,
  "../../../gatepass-api/api-contract/openapi/gatepass-v1.yaml",
);
const OUTPUT_PATH = path.resolve(packageDirectory, "src/generated/schema.d.ts");

function readInputArgument() {
  const inputFlagIndex = process.argv.indexOf("--input");
  if (inputFlagIndex === -1) {
    return DEFAULT_CONTRACT_PATH;
  }
  const inputValue = process.argv[inputFlagIndex + 1];
  if (!inputValue) {
    console.error("--input needs a path or URL.");
    process.exit(1);
  }
  return /^https?:\/\//.test(inputValue)
    ? inputValue
    : path.resolve(process.cwd(), inputValue);
}

const contractLocation = readInputArgument();
const isRemoteContract = /^https?:\/\//.test(contractLocation);

if (!isRemoteContract && !existsSync(contractLocation)) {
  console.error(
    [
      `OpenAPI bundle not found: ${contractLocation}`,
      "",
      "Bundle the contract in gatepass-api first (part files under",
      "api-contract/openapi/parts → gatepass-v1.yaml), then run this again.",
      "src/generated/schema.d.ts was left unchanged.",
    ].join("\n"),
  );
  process.exit(1);
}

const generation = spawnSync(
  "pnpm",
  ["exec", "openapi-typescript", contractLocation, "--output", OUTPUT_PATH],
  { cwd: packageDirectory, stdio: "inherit" },
);

if (generation.status !== 0) {
  process.exit(generation.status ?? 1);
}

console.log(`Wrote ${path.relative(process.cwd(), OUTPUT_PATH)}`);
