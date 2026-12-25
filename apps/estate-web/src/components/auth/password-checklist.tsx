import { CheckIcon, ClockIcon, XMarkIcon } from "@heroicons/react/20/solid";
import {
  CONSOLE_SERVER_PASSWORD_RULES,
  type ConsolePasswordRule,
  PASSWORD_TOO_LONG_MESSAGE,
  PASSWORD_TOO_LONG_SERVER_RULE,
  checkConsolePassword,
} from "@gatepass/core";
import classNames from "classnames";
import type { ApiError } from "@/api/client/request";
import { readErrorTextList } from "@/utils/functions/api-error";

/** The three rules checked while typing, plus the one only the server knows. */
export type PasswordChecklistRule = ConsolePasswordRule | "notReused";

/**
 * `met` green tick; `pending` grey clock (the server has not answered);
 * `waiting` grey, not met yet; `failed` red cross.
 */
type RuleState = "met" | "pending" | "waiting" | "failed";

/** Copy from 154 · New password, in the order the design draws it. */
const RULE_LABELS: Record<PasswordChecklistRule, string> = {
  minimumLength: "At least 10 characters",
  number: "A number",
  mixedCase: "Upper and lower case letters",
  notReused: "Not one you used before",
};

const RULE_ORDER: PasswordChecklistRule[] = [
  "minimumLength",
  "number",
  "mixedCase",
  "notReused",
];

/**
 * The checklist rows the server rejected: `PASSWORD_REUSED` fails "Not one
 * you used before"; `PASSWORD_POLICY` names its rules in
 * `details[0].rules[]` (`MIN_LENGTH_10`, `NUMBER`, `UPPER_CASE`,
 * `LOWER_CASE`).
 */
export function rejectedPasswordRules(
  error: ApiError,
): PasswordChecklistRule[] {
  if (error.code === "PASSWORD_REUSED") {
    return ["notReused"];
  }
  if (error.code !== "PASSWORD_POLICY") {
    return [];
  }
  const rejectedRows = new Set<PasswordChecklistRule>();
  for (const ruleName of readErrorTextList(error, "rules")) {
    const checklistRule = CONSOLE_SERVER_PASSWORD_RULES[ruleName];
    if (checklistRule !== undefined) {
      rejectedRows.add(checklistRule);
    }
  }
  return RULE_ORDER.filter((checklistRule) => rejectedRows.has(checklistRule));
}

/**
 * The words for a refused password that no checklist row explains: the
 * 72-character limit, otherwise the platform's own message.
 */
export function passwordRefusalMessage(error: ApiError): string {
  return readErrorTextList(error, "rules").includes(
    PASSWORD_TOO_LONG_SERVER_RULE,
  )
    ? PASSWORD_TOO_LONG_MESSAGE
    : error.message;
}

interface PasswordChecklistProps {
  id: string;
  password: string;
  /** Turns the rules that are still not met red (the field was left). */
  isTouched: boolean;
  /**
   * A new account has no earlier password, so the row is ticked at once;
   * for a reset it stays pending until the server answers.
   */
  isFirstPassword?: boolean;
  /** Rows the server rejected for the password last submitted. */
  rejectedRules?: PasswordChecklistRule[];
}

const RULE_STATE_CLASSES: Record<RuleState, string> = {
  met: "text-content",
  pending: "text-content-muted",
  waiting: "text-content-muted",
  failed: "text-danger-fg",
};

const RULE_STATE_DESCRIPTIONS: Record<RuleState, string> = {
  met: "met",
  pending: "checked when you save",
  waiting: "not met yet",
  failed: "not met",
};

const RuleIcon = ({ ruleState }: { ruleState: RuleState }) => {
  if (ruleState === "met") {
    return (
      <CheckIcon
        className="h-4 w-4 shrink-0 text-success-strong"
        aria-hidden="true"
      />
    );
  }
  if (ruleState === "failed") {
    return (
      <XMarkIcon
        className="h-4 w-4 shrink-0 text-danger-strong"
        aria-hidden="true"
      />
    );
  }
  if (ruleState === "pending") {
    return (
      <ClockIcon
        className="h-4 w-4 shrink-0 text-content-muted"
        aria-hidden="true"
      />
    );
  }
  return (
    <span
      className="mx-[5px] h-1.5 w-1.5 shrink-0 rounded-pill bg-line-dashed"
      aria-hidden="true"
    />
  );
};

/**
 * The password rules as a 2 × 2 list under the field, updated while the
 * user types. Tick = met, clock = checked by the server on save.
 */
const PasswordChecklist = ({
  id,
  password,
  isTouched,
  isFirstPassword = false,
  rejectedRules = [],
}: PasswordChecklistProps) => {
  const localRules = checkConsolePassword(password).rules;

  function stateOf(checklistRule: PasswordChecklistRule): RuleState {
    if (rejectedRules.includes(checklistRule)) {
      return "failed";
    }
    if (checklistRule === "notReused") {
      if (password === "") {
        return "waiting";
      }
      return isFirstPassword ? "met" : "pending";
    }
    const isMet = localRules.some(
      (localRule) => localRule.rule === checklistRule && localRule.isMet,
    );
    if (isMet) {
      return "met";
    }
    return isTouched ? "failed" : "waiting";
  }

  return (
    <ul
      id={id}
      aria-label="Password rules"
      className="grid grid-cols-1 gap-x-4 gap-y-1.5 min-[420px]:grid-cols-2"
    >
      {RULE_ORDER.map((checklistRule) => {
        const ruleState = stateOf(checklistRule);
        return (
          <li
            key={checklistRule}
            className={classNames(
              "flex items-center gap-1.5 text-sm",
              RULE_STATE_CLASSES[ruleState],
            )}
          >
            <RuleIcon ruleState={ruleState} />
            <span>
              {RULE_LABELS[checklistRule]}
              <span className="sr-only">
                : {RULE_STATE_DESCRIPTIONS[ruleState]}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
};

export default PasswordChecklist;
