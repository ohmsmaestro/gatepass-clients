/** 159 · Let's set up Palm Estate (WebSetupWelcome.dc.html): the "Setup checklist" card. */
import { CheckIcon } from "@heroicons/react/20/solid";
import {
  BuildingOffice2Icon,
  CalendarDaysIcon,
  CheckCircleIcon,
  DevicePhoneMobileIcon,
  HomeModernIcon,
  ShieldCheckIcon,
  UserPlusIcon,
} from "@heroicons/react/24/outline";
import classNames from "classnames";
import type { ComponentType, SVGProps } from "react";
import { useNavigate } from "react-router-dom";
import type { ApiError } from "@/api/client/request";
import type { ConsoleArea } from "@/api/interfaces/auth";
import type { SetupChecklist, SetupStep } from "@/api/interfaces/overview";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonRows } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import AuthContext from "@/context/auth-context";
import { OVERVIEW_PATH, isSetupComplete } from "@/utils/functions/setup";
import { track } from "@/utils/functions/track";

interface SetupStepDefinition {
  title: string;
  /** Helper line of a row that is still to do. */
  helper: string;
  /** Helper line of a row with something to count: "3 gates added", "2 of 3 enrolled". */
  countHelper: (setupStep: SetupStep) => string;
  /** Where "Start" goes: a page, or a page with its overlay open. */
  startPath: string;
  /** "Start" is shown only to a role that holds this area. */
  requiredArea: ConsoleArea;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

function pluralOf(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** `steps[].key` → copy and target of the design's six rows, in the contract's order. */
const SETUP_STEP_DEFINITIONS: Record<SetupStep["key"], SetupStepDefinition> = {
  GATES: {
    title: "Add your gates",
    helper: "Each gate has opening hours and one enrolled phone",
    countHelper: (setupStep) =>
      `${pluralOf(setupStep.count ?? 0, "gate", "gates")} added`,
    startPath: "/settings/estate?modal=gate&gateId=new",
    requiredArea: "SETTINGS",
    icon: BuildingOffice2Icon,
  },
  GATE_PHONES: {
    title: "Enrol a phone for each gate",
    helper: "Guards check passes on the gate phone",
    countHelper: (setupStep) =>
      setupStep.total === null
        ? `${setupStep.count ?? 0} enrolled`
        : `${setupStep.count ?? 0} of ${setupStep.total} enrolled`,
    startPath: "/guards?modal=enrol-phone",
    requiredArea: "GUARDS",
    icon: DevicePhoneMobileIcon,
  },
  GUARDS: {
    title: "Add guards",
    helper: "They create a PIN on the gate phone",
    countHelper: (setupStep) =>
      `${pluralOf(setupStep.count ?? 0, "guard", "guards")} added`,
    startPath: "/guards?drawer=add-guard",
    requiredArea: "GUARDS",
    icon: ShieldCheckIcon,
  },
  ROSTER: {
    title: "Set the shift roster",
    helper: "Guards see their shift when they sign in",
    countHelper: () => "Roster published",
    startPath: "/roster",
    requiredArea: "GUARDS",
    icon: CalendarDaysIcon,
  },
  UNITS: {
    title: "Add houses and units",
    helper: "Import a spreadsheet or add one by one",
    countHelper: (setupStep) =>
      `${pluralOf(setupStep.count ?? 0, "unit", "units")} added`,
    startPath: "/units?modal=import",
    requiredArea: "PEOPLE",
    icon: HomeModernIcon,
  },
  LANDLORDS: {
    title: "Invite landlords",
    helper: "They invite their own tenants",
    countHelper: (setupStep) =>
      `${pluralOf(setupStep.count ?? 0, "landlord", "landlords")} invited`,
    startPath: "/landlords?modal=invite",
    requiredArea: "PEOPLE",
    icon: UserPlusIcon,
  },
};

interface SetupStepRowProps {
  setupStep: SetupStep;
  stepDefinition: SetupStepDefinition;
}

const SetupStepRow = ({ setupStep, stepDefinition }: SetupStepRowProps) => {
  const navigate = useNavigate();
  const { can } = AuthContext.useContainer();
  const StepIcon = stepDefinition.icon;
  const isDone = setupStep.done;
  /** A step with a target that is part of the way there: "2 of 3 enrolled". */
  const hasPartialCount =
    setupStep.total !== null && (setupStep.count ?? 0) > 0;

  return (
    <li className="flex items-center gap-3 border-b border-line-soft py-3.5 last:border-b-0">
      {isDone ? (
        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-pill bg-primary-500 text-white">
          <CheckIcon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      ) : (
        <span
          className="h-5 w-5 shrink-0 rounded-pill border border-dashed border-line-dashed"
          aria-hidden="true"
        />
      )}
      <span
        className={classNames(
          "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded",
          isDone
            ? "bg-neutral-bg text-content-muted"
            : "bg-primary-100 text-primary-500",
        )}
      >
        <StepIcon className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p
          className={classNames(
            "text-base",
            isDone
              ? "text-content-muted line-through"
              : "font-semibold text-content",
          )}
        >
          <span className="sr-only">{isDone ? "Done: " : "To do: "}</span>
          {stepDefinition.title}
        </p>
        <p className="text-sm text-content-secondary">
          {isDone || hasPartialCount
            ? stepDefinition.countHelper(setupStep)
            : stepDefinition.helper}
        </p>
      </div>
      {!isDone && can(stepDefinition.requiredArea) ? (
        <Button
          variant="outline"
          dimension="sm"
          aria-label={`Start: ${stepDefinition.title}`}
          onClick={() => {
            track("setup_step_started", { step: setupStep.key });
            navigate(stepDefinition.startPath);
          }}
        >
          Start
        </Button>
      ) : null}
    </li>
  );
};

interface SetupChecklistCardProps {
  setupChecklist: SetupChecklist | undefined;
  error: ApiError | null;
  onRetry: () => void;
}

/**
 * The checklist is computed by the platform from data, never ticked by
 * hand: this card only draws it. At 6 of 6 it collapses to a success line.
 */
const SetupChecklistCard = ({
  setupChecklist,
  error,
  onRetry,
}: SetupChecklistCardProps) => {
  const navigate = useNavigate();

  if (!setupChecklist) {
    return (
      <Card>
        <h2 className="mb-4 text-md font-semibold text-content">
          Setup checklist
        </h2>
        {error ? (
          <ErrorState
            message="We couldn’t load the setup checklist."
            onRetry={onRetry}
          />
        ) : (
          <SkeletonRows rows={6} label="Loading the setup checklist" />
        )}
      </Card>
    );
  }

  const isComplete = isSetupComplete(setupChecklist);
  const progressPercentage =
    setupChecklist.total > 0
      ? Math.round((setupChecklist.done / setupChecklist.total) * 100)
      : 0;
  return (
    <Card>
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-md font-semibold text-content">Setup checklist</h2>
        <StatusBadge
          status="SETUP_PROGRESS"
          tone="success"
          label={
            isComplete
              ? "All done"
              : `${setupChecklist.done} of ${setupChecklist.total} done`
          }
        />
      </div>
      <div
        role="progressbar"
        aria-label="Setup progress"
        aria-valuemin={0}
        aria-valuemax={setupChecklist.total}
        aria-valuenow={setupChecklist.done}
        className="mt-3 h-1.5 w-full overflow-hidden rounded-pill bg-line-soft"
      >
        <div
          className="h-full rounded-pill bg-primary-500"
          style={{ width: `${progressPercentage}%` }}
        />
      </div>

      {isComplete ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <CheckCircleIcon
            className="h-5 w-5 shrink-0 text-success-strong"
            aria-hidden="true"
          />
          <p className="min-w-0 flex-1 text-base text-content">
            Everything is set up. Your estate is ready.
          </p>
          <Button
            variant="primary"
            dimension="md"
            onClick={() => navigate(OVERVIEW_PATH)}
          >
            Go to overview
          </Button>
        </div>
      ) : (
        <ul className="mt-2">
          {setupChecklist.steps.map((setupStep) => (
            <SetupStepRow
              key={setupStep.key}
              setupStep={setupStep}
              stepDefinition={SETUP_STEP_DEFINITIONS[setupStep.key]}
            />
          ))}
        </ul>
      )}
    </Card>
  );
};

export default SetupChecklistCard;
