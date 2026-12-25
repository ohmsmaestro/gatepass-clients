/** 184 · Houses & units — import units (WebImportUnits.dc.html): step 3, not designed. */
import { CheckIcon } from "@heroicons/react/20/solid";
import { plural } from "@gatepass/core";
import type { UnitImportJob } from "@/api/interfaces/unit-imports";
import { ProgressBar } from "@/components/ui/progress-bar";
import { importResultDetail } from "@/utils/functions/unit-imports";

/** Shown while the count of rows added is not known yet. */
const INDETERMINATE_PERCENT = 60;

interface ImportResultStepProps {
  importJob: UnitImportJob;
  /** Rows added; `null` while the import is still running. */
  importedCount: number | null;
}

/**
 * "Importing 84 units…", then "84 units added" with "6 skipped · 2 not
 * imported". The words are the minimum of estate PRD 6.8.
 */
const ImportResultStep = ({
  importJob,
  importedCount,
}: ImportResultStepProps) => {
  if (importedCount === null) {
    const progressLabel = `Importing ${plural(importJob.ready, "unit")}…`;
    return (
      <div role="status" className="rounded-xl border border-line px-4 py-4">
        <p className="mb-3 text-base font-semibold text-content">
          {progressLabel}
        </p>
        <ProgressBar percent={INDETERMINATE_PERCENT} label={progressLabel} />
      </div>
    );
  }

  return (
    <div
      role="status"
      className="flex flex-col items-center gap-1 rounded-xl bg-paper px-5 py-8 text-center"
    >
      <span className="mb-2 inline-flex h-10 w-10 items-center justify-center rounded-pill bg-primary-500 text-white">
        <CheckIcon className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="text-md font-semibold text-content">
        {plural(importedCount, "unit")} added
      </p>
      <p className="font-figure text-base tabular-nums text-content-secondary">
        {importResultDetail(importJob)}
      </p>
    </div>
  );
};

export default ImportResultStep;
