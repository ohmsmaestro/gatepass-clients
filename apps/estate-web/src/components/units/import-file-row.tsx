/** 184 · Houses & units — import units (WebImportUnits.dc.html): the uploaded file row. */
import { DocumentTextIcon } from "@heroicons/react/24/outline";
import { ProgressBar } from "@/components/ui/progress-bar";
import { TextButton } from "@/components/ui/text-link";
import { importFileMeta } from "@/utils/functions/unit-imports";

/** Not designed: a restored job does not say what its file was called. */
const UNNAMED_FILE_LABEL = "Uploaded spreadsheet";

interface ImportFileRowProps {
  /** `null` after a reload: the contract's job does not name its file. */
  fileName: string | null;
  rowsTotal: number | null;
  sizeBytes: number | null;
  /** While the file is sent and checked: the bar and its words. */
  progress?: { percent: number; label: string };
  /** "Replace": back to the upload with a new file. */
  onReplace?: () => void;
}

/** Document tile, "palm-estate-units.xlsx", "92 rows · 18 KB", "Replace". */
const ImportFileRow = ({
  fileName,
  rowsTotal,
  sizeBytes,
  progress,
  onReplace,
}: ImportFileRowProps) => (
  <div className="rounded-xl border border-line px-4 py-3">
    <div className="flex items-center gap-3">
      <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded bg-primary-100 text-primary-500">
        <DocumentTextIcon className="h-[18px] w-[18px]" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-semibold text-content">
          {fileName ?? UNNAMED_FILE_LABEL}
        </p>
        <p className="font-figure text-sm tabular-nums text-content-secondary">
          {progress ? progress.label : importFileMeta(rowsTotal, sizeBytes)}
        </p>
      </div>
      {onReplace ? <TextButton onClick={onReplace}>Replace</TextButton> : null}
    </div>
    {progress ? (
      <div role="status" className="mt-3">
        <ProgressBar percent={progress.percent} label={progress.label} />
      </div>
    ) : null}
  </div>
);

export default ImportFileRow;
