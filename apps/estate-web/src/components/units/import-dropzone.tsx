/** 184 · Houses & units — import units (WebImportUnits.dc.html): step 1, not designed. */
import { ArrowUpTrayIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import { type DragEvent, useRef, useState } from "react";
import { IMPORT_FILE_ACCEPT } from "@/utils/functions/unit-imports";

const FILE_INPUT_ID = "import-units-file";
const ERROR_ID = "import-units-file-error";

interface ImportDropzoneProps {
  /** Why the last file was refused; shown under the dropzone. */
  errorMessage: string | null;
  onFileChosen: (spreadsheet: File) => void;
}

/**
 * Where the spreadsheet is dropped or chosen. The words are the minimum
 * of estate PRD 6.8; the artboard starts at the check.
 */
const ImportDropzone = ({
  errorMessage,
  onFileChosen,
}: ImportDropzoneProps) => {
  const fileInput = useRef<HTMLInputElement>(null);
  const [isDraggedOver, setIsDraggedOver] = useState(false);

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDraggedOver(false);
    const droppedFile = event.dataTransfer.files[0];
    if (droppedFile) {
      onFileChosen(droppedFile);
    }
  }

  return (
    <div>
      <div
        onDragOver={(event) => {
          event.preventDefault();
          setIsDraggedOver(true);
        }}
        onDragLeave={() => setIsDraggedOver(false)}
        onDrop={handleDrop}
        className={classNames(
          "flex flex-col items-center gap-1 rounded-xl border border-dashed px-5 py-8 text-center",
          isDraggedOver
            ? "border-primary-500 bg-primary-100"
            : errorMessage
              ? "border-danger-strong bg-white"
              : "border-line-dashed bg-paper",
        )}
      >
        <span className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded bg-white text-content-secondary">
          <ArrowUpTrayIcon className="h-[18px] w-[18px]" aria-hidden="true" />
        </span>
        <p className="text-base font-semibold text-content">
          Drop your spreadsheet here or{" "}
          <label
            htmlFor={FILE_INPUT_ID}
            className="cursor-pointer rounded-xs text-primary-500 hover:underline focus-within:ring-2 focus-within:ring-focus"
          >
            choose a file
            <input
              ref={fileInput}
              id={FILE_INPUT_ID}
              type="file"
              accept={IMPORT_FILE_ACCEPT}
              className="sr-only"
              aria-describedby={errorMessage ? ERROR_ID : undefined}
              onChange={(event) => {
                const chosenFile = event.target.files?.[0];
                // The same file can be chosen again after a refusal.
                event.target.value = "";
                if (chosenFile) {
                  onFileChosen(chosenFile);
                }
              }}
            />
          </label>
        </p>
        <p className="text-sm text-content-secondary">
          .xlsx or .csv, up to 2,000 rows
        </p>
      </div>
      {errorMessage ? (
        <p id={ERROR_ID} role="alert" className="mt-2 text-sm text-danger-fg">
          {errorMessage}
        </p>
      ) : null}
    </div>
  );
};

export default ImportDropzone;
