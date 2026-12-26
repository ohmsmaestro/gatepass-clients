/**
 * Static scan of analytics payloads for personal data (TEN-222, LND-245,
 * guard PRD section 9). Run from the repository root:
 *
 *   pnpm check:analytics
 *
 * It reads the source of the three mobile apps with the TypeScript
 * compiler (nothing is bundled, run or sent anywhere) and looks at every
 * call that queues an analytics event:
 *
 *   tenant, landlord   analytics.track("event", { … })
 *   guard              trackEvent("event", { … })
 *
 * Two checks per call:
 *
 *   1. Property names. The type of the payload is resolved, so a payload
 *      built by a helper is covered too. A property whose name says
 *      personal data (phone, email, a name, an address, an amount, a gate
 *      code, a token, a reference, free text, …) fails, unless its type is
 *      boolean (`has_email`, `had_phone`: a flag, not the value) or it is
 *      on the short list of banded names (`amount_band`).
 *   2. Property values. In the object literal of the payload (and in the
 *      object a helper returns, one step away) a value that reads a
 *      personal field (`user.phone`, `values.guestName`, `amountKobo`, …)
 *      fails, unless it is only compared, counted, negated or banded
 *      (`phone !== null`, `names.length`, `amountBandOf(amountKobo)`).
 *      Of `account.signedOutOthers` the field is checked, not the object.
 *
 * The same property-name check runs over the declared event maps
 * (`TenantAnalyticsEvents`, `LandlordAnalyticsEvents`), so an event that
 * is declared but not yet fired is covered as well.
 *
 * This is a static check of types and call sites. It is not the scan of a
 * recorded regression run that TEN-222 also asks for: that needs a debug
 * event stream, which does not exist yet.
 *
 * Exits with 1 and lists every hit when something is found.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const repositoryRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);

/** The apps, the calls that queue an event in each, and the event maps. */
const APPLICATIONS = [
  {
    name: "tenant",
    isTrackCall: (callee) => isMethodCall(callee, "analytics", "track"),
    eventMaps: [
      { file: "src/lib/analytics.ts", interfaceName: "TenantAnalyticsEvents" },
    ],
  },
  {
    name: "landlord",
    isTrackCall: (callee) => isMethodCall(callee, "analytics", "track"),
    eventMaps: [
      {
        file: "src/shared/analytics/analytics.ts",
        interfaceName: "LandlordAnalyticsEvents",
      },
    ],
  },
  {
    name: "guard",
    isTrackCall: (callee) =>
      ts.isIdentifier(callee) && callee.text === "trackEvent",
    eventMaps: [],
  },
];

/**
 * Words that make a property name, or a value read into a payload,
 * personal data. A name is split into words first (`guest_name`,
 * `guestName` → guest, name), so `rename` or `filename` do not match.
 */
const PERSONAL_WORDS = new Set([
  "phone",
  "msisdn",
  "mobile",
  "email",
  "name",
  "firstname",
  "lastname",
  "surname",
  "fullname",
  "address",
  "street",
  "amount",
  "naira",
  "kobo",
  "balance",
  "rent",
  "token",
  "reference",
  "nuban",
  "bvn",
  "nin",
  "note",
  "message",
  "comment",
  "description",
  "plate",
  "otp",
  "password",
  "birthday",
  "photo",
]);

/** Word pairs that are personal data only together. */
const PERSONAL_WORD_PAIRS = [
  ["gate", "code"],
  ["pass", "code"],
  ["access", "code"],
  ["invite", "code"],
  ["account", "number"],
  ["meter", "number"],
  ["identity", "number"],
  ["free", "text"],
  ["date", "birth"],
];

/** Property names that are allowed although a word in them matches. */
const ALLOWED_PROPERTY_NAMES = new Set([
  // A band ("UNDER_10K" … "OVER_1M"), never the amount.
  "amount_band",
  // How long the power token took to arrive, in seconds; not the token.
  "seconds_to_token",
  // "SMS" or "WHATSAPP": how the code was sent; not the code.
  "otp_channel",
]);

/** Values that may be read into a payload although a word in them matches. */
const ALLOWED_VALUE_NAMES = new Set([
  // The name of a screen's route ("PassShare"), without its parameters.
  "routeName",
  // "YEARLY", "MONTHLY", …: how often rent is due; not the rent.
  "rentFrequency",
]);

/**
 * Functions whose answer is a band, a count or a flag, so what goes in
 * does not come out: a personal value inside the call is not a hit.
 */
const REDUCING_FUNCTION_NAMES = new Set(["Boolean", "Number.isFinite"]);
/** `amountBandOf(…)`, `percentChangeBucket(…)`: the answer is a band. */
const REDUCING_FUNCTION_PATTERN = /(Band|Bucket)(Of)?$/;

const COMPARISON_OPERATORS = new Set([
  ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsEqualsToken,
  ts.SyntaxKind.EqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsToken,
  ts.SyntaxKind.GreaterThanToken,
  ts.SyntaxKind.GreaterThanEqualsToken,
  ts.SyntaxKind.LessThanToken,
  ts.SyntaxKind.LessThanEqualsToken,
  ts.SyntaxKind.InKeyword,
  ts.SyntaxKind.InstanceOfKeyword,
]);

/** How many steps a payload is followed to the object that builds it. */
const MAXIMUM_HELPER_DEPTH = 2;

function isMethodCall(callee, objectName, methodName) {
  return (
    ts.isPropertyAccessExpression(callee) &&
    callee.name.text === methodName &&
    ts.isIdentifier(callee.expression) &&
    callee.expression.text === objectName
  );
}

function wordsOf(identifierName) {
  return identifierName
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word.length > 0)
    .map((word) => word.toLowerCase());
}

/** The personal word (or pair) in a name, or `null`. */
function personalWordIn(identifierName) {
  const words = wordsOf(identifierName);
  const joinedName = words.join("");
  for (const word of words) {
    if (PERSONAL_WORDS.has(word)) {
      return word;
    }
  }
  if (PERSONAL_WORDS.has(joinedName)) {
    return joinedName;
  }
  for (const [firstWord, secondWord] of PERSONAL_WORD_PAIRS) {
    if (words.includes(firstWord) && words.includes(secondWord)) {
      return `${firstWord} ${secondWord}`;
    }
  }
  return null;
}

function loadProgram(applicationFolder) {
  const configPath = path.join(applicationFolder, "tsconfig.json");
  const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
  if (configFile.error !== undefined) {
    throw new Error(`Cannot read ${configPath}.`);
  }
  const parsedConfig = ts.parseJsonConfigFileContent(
    configFile.config,
    ts.sys,
    applicationFolder,
  );
  return ts.createProgram({
    rootNames: parsedConfig.fileNames,
    options: { ...parsedConfig.options, noEmit: true },
  });
}

function isBooleanType(checker, type) {
  const withoutUndefined = checker.getNonNullableType(type);
  const memberTypes = withoutUndefined.isUnion()
    ? withoutUndefined.types
    : [withoutUndefined];
  return memberTypes.every(
    (memberType) =>
      (memberType.flags &
        (ts.TypeFlags.Boolean | ts.TypeFlags.BooleanLiteral)) !==
      0,
  );
}

function scanApplication(application) {
  const applicationFolder = path.join(repositoryRoot, "apps", application.name);
  const sourceFolder = path.join(applicationFolder, "src") + path.sep;
  const program = loadProgram(applicationFolder);
  const checker = program.getTypeChecker();
  const hits = [];
  let trackCallCount = 0;
  let declaredEventCount = 0;

  function positionOf(node) {
    const sourceFile = node.getSourceFile();
    const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart());
    return `${path.relative(repositoryRoot, sourceFile.fileName)}:${line + 1}`;
  }

  function checkPropertyName(propertyName, propertyType, node, eventName) {
    if (ALLOWED_PROPERTY_NAMES.has(propertyName)) {
      return;
    }
    const personalWord = personalWordIn(propertyName);
    if (personalWord === null || isBooleanType(checker, propertyType)) {
      return;
    }
    hits.push(
      `${positionOf(node)}  event "${eventName}": property "${propertyName}" names personal data ("${personalWord}") and is not a flag.`,
    );
  }

  /** Check 1: the names and types of the properties of a payload type. */
  function checkPayloadType(payloadType, node, eventName) {
    const memberTypes = payloadType.isUnion()
      ? payloadType.types
      : [payloadType];
    for (const memberType of memberTypes) {
      for (const property of checker.getPropertiesOfType(memberType)) {
        checkPropertyName(
          property.getName(),
          checker.getTypeOfSymbolAtLocation(property, node),
          node,
          eventName,
        );
      }
    }
  }

  /** Check 2: a value that carries a personal field into the payload. */
  function checkValue(valueNode, propertyName, eventName) {
    function visit(node) {
      if (
        ts.isBinaryExpression(node) &&
        COMPARISON_OPERATORS.has(node.operatorToken.kind)
      ) {
        return;
      }
      if (
        ts.isPrefixUnaryExpression(node) &&
        node.operator === ts.SyntaxKind.ExclamationToken
      ) {
        return;
      }
      if (ts.isTypeOfExpression(node)) {
        return;
      }
      if (
        ts.isCallExpression(node) &&
        (REDUCING_FUNCTION_NAMES.has(node.expression.getText()) ||
          REDUCING_FUNCTION_PATTERN.test(node.expression.getText()))
      ) {
        return;
      }
      if (
        ts.isPropertyAccessExpression(node) &&
        (node.name.text === "length" || node.name.text === "size")
      ) {
        return;
      }
      // The condition of `a ? b : c` decides, it does not travel.
      if (ts.isConditionalExpression(node)) {
        visit(node.whenTrue);
        visit(node.whenFalse);
        return;
      }
      if (ts.isStringLiteralLike(node) || ts.isNumericLiteral(node)) {
        return;
      }
      const readName = ts.isPropertyAccessExpression(node)
        ? node.name.text
        : ts.isIdentifier(node)
          ? node.text
          : null;
      if (readName !== null && !ALLOWED_VALUE_NAMES.has(readName)) {
        const personalWord = personalWordIn(readName);
        if (personalWord !== null) {
          hits.push(
            `${positionOf(node)}  event "${eventName}": property "${propertyName}" is set from "${node.getText()}" (personal data: "${personalWord}").`,
          );
          return;
        }
      }
      if (ts.isPropertyAccessExpression(node)) {
        // `account.signedOutOthers`: the field read is what travels, so
        // the object it is read from is not checked by its own name.
        if (!ts.isIdentifier(node.expression)) {
          visit(node.expression);
        }
        return;
      }
      ts.forEachChild(node, visit);
    }
    visit(valueNode);
  }

  function checkObjectLiteral(objectLiteral, eventName, depth) {
    for (const property of objectLiteral.properties) {
      if (ts.isPropertyAssignment(property)) {
        checkValue(property.initializer, property.name.getText(), eventName);
      } else if (ts.isShorthandPropertyAssignment(property)) {
        checkValue(property.name, property.name.text, eventName);
      } else if (ts.isSpreadAssignment(property)) {
        checkPayloadExpression(property.expression, eventName, depth);
      }
    }
  }

  /** Follows a payload to the object literal that builds it. */
  function checkPayloadExpression(expression, eventName, depth) {
    if (ts.isParenthesizedExpression(expression)) {
      checkPayloadExpression(expression.expression, eventName, depth);
      return;
    }
    if (ts.isObjectLiteralExpression(expression)) {
      checkObjectLiteral(expression, eventName, depth);
      return;
    }
    if (ts.isConditionalExpression(expression)) {
      checkPayloadExpression(expression.whenTrue, eventName, depth);
      checkPayloadExpression(expression.whenFalse, eventName, depth);
      return;
    }
    if (depth >= MAXIMUM_HELPER_DEPTH) {
      return;
    }
    if (ts.isCallExpression(expression)) {
      const declaration = checker
        .getResolvedSignature(expression)
        ?.getDeclaration();
      if (declaration === undefined || declaration.body === undefined) {
        return;
      }
      if (!ts.isBlock(declaration.body)) {
        checkPayloadExpression(declaration.body, eventName, depth + 1);
        return;
      }
      const visitReturns = (node) => {
        if (ts.isFunctionLike(node)) {
          return;
        }
        if (ts.isReturnStatement(node) && node.expression !== undefined) {
          checkPayloadExpression(node.expression, eventName, depth + 1);
        }
        ts.forEachChild(node, visitReturns);
      };
      ts.forEachChild(declaration.body, visitReturns);
      return;
    }
    if (ts.isIdentifier(expression)) {
      const declaration =
        checker.getSymbolAtLocation(expression)?.valueDeclaration;
      if (
        declaration !== undefined &&
        ts.isVariableDeclaration(declaration) &&
        declaration.initializer !== undefined
      ) {
        checkPayloadExpression(declaration.initializer, eventName, depth + 1);
      }
    }
  }

  function visitSourceNode(node) {
    if (ts.isCallExpression(node) && application.isTrackCall(node.expression)) {
      trackCallCount += 1;
      const [eventArgument, payloadArgument] = node.arguments;
      const eventName =
        eventArgument !== undefined && ts.isStringLiteralLike(eventArgument)
          ? eventArgument.text
          : (eventArgument?.getText() ?? "?");
      if (payloadArgument !== undefined) {
        checkPayloadType(
          checker.getTypeAtLocation(payloadArgument),
          payloadArgument,
          eventName,
        );
        checkPayloadExpression(payloadArgument, eventName, 0);
      }
    }
    ts.forEachChild(node, visitSourceNode);
  }

  for (const sourceFile of program.getSourceFiles()) {
    if (
      sourceFile.isDeclarationFile ||
      !sourceFile.fileName.startsWith(sourceFolder)
    ) {
      continue;
    }
    visitSourceNode(sourceFile);
  }

  for (const eventMap of application.eventMaps) {
    const eventMapFile = program.getSourceFile(
      path.join(applicationFolder, eventMap.file),
    );
    const eventMapDeclaration = eventMapFile?.statements.find(
      (statement) =>
        ts.isInterfaceDeclaration(statement) &&
        statement.name.text === eventMap.interfaceName,
    );
    if (eventMapDeclaration === undefined) {
      hits.push(
        `apps/${application.name}/${eventMap.file}  the event map "${eventMap.interfaceName}" was not found; the scan cannot cover it.`,
      );
      continue;
    }
    for (const member of eventMapDeclaration.members) {
      if (!ts.isPropertySignature(member) || member.type === undefined) {
        continue;
      }
      declaredEventCount += 1;
      checkPayloadType(
        checker.getTypeFromTypeNode(member.type),
        member,
        member.name.getText(),
      );
    }
  }

  return { hits, trackCallCount, declaredEventCount };
}

let totalHitCount = 0;
for (const application of APPLICATIONS) {
  const { hits, trackCallCount, declaredEventCount } =
    scanApplication(application);
  const uniqueHits = [...new Set(hits)];
  console.log(
    `${application.name.padEnd(9)} ${String(trackCallCount).padStart(4)} event calls, ${String(declaredEventCount).padStart(4)} declared events: ${uniqueHits.length === 0 ? "no personal data found" : `${uniqueHits.length} hit(s)`}`,
  );
  for (const hit of uniqueHits) {
    console.error(`  - ${hit}`);
  }
  totalHitCount += uniqueHits.length;
  if (trackCallCount === 0) {
    console.error(
      `  - apps/${application.name}: no event call was found; the scan no longer matches how the app tracks.`,
    );
    totalHitCount += 1;
  }
}

if (totalHitCount > 0) {
  console.error(
    `\ncheck-analytics-payloads: ${totalHitCount} problem(s). An analytics event may carry ids, enums, counts, flags and bands only.`,
  );
  process.exit(1);
}
console.log("\nNo personal data in analytics payloads.");
