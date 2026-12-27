// Layering check of the mobile apps (TEN-101; tenant ARCHITECTURE section 3,
// landlord ARCHITECTURE: layering). It reads every source file's imports
// and fails when a lower layer reaches up into a higher one:
//
//   Screen (features/*/screens, features/*/components)
//     │ uses
//   Hooks  (features/*/hooks)
//     │ uses
//   Model  (features/*/model) and the feature's API calls (features/*/api)
//     │ uses
//   Data and platform (src/data, src/lib, src/state, src/copy, packages)
//
// It stands where a dependency-cruiser run would: the same "forbidden
// dependency" rules, written against the TypeScript compiler's own import
// scanner so the repository needs no further tool. ESLint keeps the rules
// about single imports (no deep cross-feature imports, no API client in a
// screen, `model/` free of React); this script checks the direction of the
// whole graph and that no package imports an app.
//
//   pnpm check:layering
//
// Exits 1 and lists every violation as `file -> import (rule)`.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const typescript = require("typescript");

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

const SOURCE_EXTENSIONS = [".ts", ".tsx"];
const SKIPPED_DIRECTORIES = new Set([
  "node_modules",
  "dist",
  "android",
  "ios",
  ".expo",
  ".turbo",
  "generated",
]);

function listSourceFiles(directory) {
  const sourceFiles = [];
  for (const entryName of readdirSync(directory)) {
    if (SKIPPED_DIRECTORIES.has(entryName)) {
      continue;
    }
    const entryPath = path.join(directory, entryName);
    if (statSync(entryPath).isDirectory()) {
      sourceFiles.push(...listSourceFiles(entryPath));
    } else if (
      SOURCE_EXTENSIONS.includes(path.extname(entryName)) &&
      !entryName.endsWith(".d.ts")
    ) {
      sourceFiles.push(entryPath);
    }
  }
  return sourceFiles;
}

/** The repository-relative path an import points at, or the package name. */
function resolveImport(importingFile, importedName) {
  if (importedName.startsWith(".")) {
    return path
      .relative(
        repositoryRoot,
        path.resolve(path.dirname(importingFile), importedName),
      )
      .split(path.sep)
      .join("/");
  }
  return importedName;
}

/**
 * The modules a file loads when it runs: `import`, `export … from`,
 * `import()` and `require()`. A type-only import or export is erased by
 * the compiler and ties nothing together, so it is left out.
 */
function listImports(sourceFile) {
  const parsedFile = typescript.createSourceFile(
    sourceFile,
    readFileSync(sourceFile, "utf8"),
    typescript.ScriptTarget.Latest,
    false,
  );
  const importedNames = [];

  function visit(node) {
    if (
      (typescript.isImportDeclaration(node) ||
        typescript.isExportDeclaration(node)) &&
      node.moduleSpecifier !== undefined &&
      typescript.isStringLiteral(node.moduleSpecifier)
    ) {
      const isTypeOnly = typescript.isImportDeclaration(node)
        ? node.importClause?.isTypeOnly === true
        : node.isTypeOnly;
      if (!isTypeOnly) {
        importedNames.push(node.moduleSpecifier.text);
      }
      return;
    }
    if (
      typescript.isCallExpression(node) &&
      (node.expression.kind === typescript.SyntaxKind.ImportKeyword ||
        (typescript.isIdentifier(node.expression) &&
          node.expression.text === "require")) &&
      node.arguments.length === 1 &&
      typescript.isStringLiteral(node.arguments[0])
    ) {
      importedNames.push(node.arguments[0].text);
    }
    typescript.forEachChild(node, visit);
  }

  visit(parsedFile);
  return importedNames.map((importedName) =>
    resolveImport(sourceFile, importedName),
  );
}

/**
 * The layer of a file inside one app, from its path below `src/`.
 * `null`: the file is outside the layered part (the app root, navigators,
 * a feature's `index.ts` and `shared.ts`, which re-export across layers).
 */
function layerOf(pathBelowSource) {
  const featureFolder = /^features\/[^/]+\/([^/]+)\//.exec(pathBelowSource);
  if (featureFolder !== null) {
    const folderName = featureFolder[1];
    if (folderName === "screens" || folderName === "components") {
      return "screen";
    }
    if (folderName === "hooks") {
      return "hooks";
    }
    if (folderName === "model") {
      return "model";
    }
    if (folderName === "api") {
      return "api";
    }
    return null;
  }
  if (/^(data|lib|state|copy|shared)\//.test(pathBelowSource)) {
    return "platform";
  }
  return null;
}

/** What each layer may not import, by the layer of the imported file. */
const FORBIDDEN_LAYERS = {
  hooks: {
    screen: "a hook may not import a screen or a component",
  },
  model: {
    screen: "model/ may not import a screen or a component",
    hooks: "model/ may not import a hook",
  },
  api: {
    screen: "a feature's API calls may not import a screen or a component",
    hooks: "a feature's API calls may not import a hook",
  },
  platform: {
    screen: "data, lib, state and copy may not import a screen or a component",
    hooks: "data, lib, state and copy may not import a feature's hook",
  },
};

const LAYERED_APPS = ["tenant", "landlord"];
const APP_NAMES = ["tenant", "landlord", "guard", "estate-web"];

const violations = [];
let checkedFileCount = 0;
let checkedImportCount = 0;

for (const appName of LAYERED_APPS) {
  const sourceRoot = `apps/${appName}/src`;
  for (const sourceFile of listSourceFiles(
    path.join(repositoryRoot, sourceRoot),
  )) {
    const relativeFile = path
      .relative(repositoryRoot, sourceFile)
      .split(path.sep)
      .join("/");
    const importingLayer = layerOf(relativeFile.slice(sourceRoot.length + 1));
    checkedFileCount += 1;
    for (const importedPath of listImports(sourceFile)) {
      checkedImportCount += 1;
      const otherApp = APP_NAMES.find(
        (otherAppName) =>
          otherAppName !== appName &&
          importedPath.startsWith(`apps/${otherAppName}/`),
      );
      if (otherApp !== undefined) {
        violations.push(
          `${relativeFile} -> ${importedPath} (an app may not import another app)`,
        );
        continue;
      }
      if (
        importingLayer === null ||
        !importedPath.startsWith(`${sourceRoot}/`)
      ) {
        continue;
      }
      const importedLayer = layerOf(
        importedPath.slice(sourceRoot.length + 1) + "/",
      );
      const reason =
        importedLayer === null
          ? undefined
          : FORBIDDEN_LAYERS[importingLayer]?.[importedLayer];
      if (reason !== undefined) {
        violations.push(`${relativeFile} -> ${importedPath} (${reason})`);
      }
    }
  }
}

// A shared package is below every app.
for (const sourceFile of listSourceFiles(
  path.join(repositoryRoot, "packages"),
)) {
  const relativeFile = path
    .relative(repositoryRoot, sourceFile)
    .split(path.sep)
    .join("/");
  checkedFileCount += 1;
  for (const importedPath of listImports(sourceFile)) {
    checkedImportCount += 1;
    if (importedPath.startsWith("apps/")) {
      violations.push(
        `${relativeFile} -> ${importedPath} (a package may not import an app)`,
      );
    }
  }
}

if (violations.length > 0) {
  console.error(`Layering: ${violations.length} violation(s)\n`);
  for (const violation of violations) {
    console.error(`  ${violation}`);
  }
  process.exit(1);
}
console.log(
  `Layering: ${checkedFileCount} files, ${checkedImportCount} imports, no violation.`,
);
