/** 184 · Houses & units — import units (WebImportUnits.dc.html) */
import { ArrowDownTrayIcon } from "@heroicons/react/24/outline";
import { plural } from "@gatepass/core";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { UnitImportJob } from "@/api/interfaces/unit-imports";
import {
  commitUnitImportApi,
  createUnitImportApi,
  getUnitImportApi,
  getUnitImportTemplateApi,
} from "@/api/unit-imports";
import { useFileUpload } from "@/components/hooks/use-file-upload";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifyWarning } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { SkeletonRows } from "@/components/ui/skeleton";
import { Stepper } from "@/components/ui/stepper";
import { TextButton } from "@/components/ui/text-link";
import { saveFile } from "@/utils/functions/files";
import {
  CHECK_STEP,
  IMPORT_NOT_AVAILABLE_MESSAGE,
  IMPORT_STEP,
  IMPORT_STEPS,
  UNREADABLE_FILE_MESSAGE,
  UPLOAD_STEP,
  importErrorMessage,
  importFileProblem,
  isImportJobPending,
} from "@/utils/functions/unit-imports";
import ImportCheckStep from "./import-check-step";
import ImportDropzone from "./import-dropzone";
import ImportFileRow from "./import-file-row";
import ImportResultStep from "./import-result-step";
import { track } from "@/utils/functions/track";

/** The check is polled every 2 s while the platform works on the job. */
const POLL_INTERVAL_MILLISECONDS = 2000;
/** Not designed: a `?job=` link to an import that is gone. */
const JOB_GONE_MESSAGE =
  "That import is no longer available. Upload the spreadsheet again.";

/** The chosen file's own name and size; the contract's job has neither. */
interface ChosenFile {
  name: string;
  sizeBytes: number;
}

interface ImportUnitsModalProps {
  isOpen: boolean;
  /** `?job=`: the import to restore, so a reload returns to the check. */
  jobId: string | null;
  /** Puts the job in the address bar, or takes it out (`null`). */
  onJobChange: (jobId: string | null) => void;
  onClose: () => void;
  /** Units were added: the list behind the modal is out of date. */
  onImported: () => void;
}

/**
 * Adds many units from one spreadsheet, in three steps. Upload sends the
 * file; Check shows what the platform found (ready, already there, need
 * fixing) and adds nothing; Import adds the ready rows only. Rows are
 * never fixed here: a corrected file is uploaded with "Replace". The job
 * id lives in the address bar, so a reload comes back to the check.
 */
const ImportUnitsModal = ({
  isOpen,
  jobId,
  onJobChange,
  onClose,
  onImported,
}: ImportUnitsModalProps) => {
  const navigate = useNavigate();
  const fileUpload = useFileUpload("IMPORT");
  const createImportRequest = useRequest(createUnitImportApi);
  const commitRequest = useRequest(commitUnitImportApi);
  const templateRequest = useRequest(getUnitImportTemplateApi);

  const [chosenFile, setChosenFile] = useState<ChosenFile | null>(null);
  const [importJob, setImportJob] = useState<UnitImportJob | null>(null);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [importedCount, setImportedCount] = useState<number | null>(null);
  /** A job this modal let go of ("Replace"), while the URL still names it. */
  const [releasedJobId, setReleasedJobId] = useState<string | null>(null);
  /** One key per job, so a repeated "Import" cannot add the rows twice. */
  const commitKey = useRef<{ jobId: string; key: string } | null>(null);

  /** The job of a file sent from this modal, until its check is tracked. */
  const sentJobId = useRef<string | null>(null);

  const isSending = fileUpload.isUploading || createImportRequest.isLoading;
  const loadedJobId = importJob?.id ?? null;

  // A closed modal forgets everything: the next opening starts clean.
  useEffect(() => {
    if (!isOpen) {
      setChosenFile(null);
      setImportJob(null);
      setUploadMessage(null);
      setImportedCount(null);
      setReleasedJobId(null);
    }
  }, [isOpen]);

  // `?job=` names an import this modal does not hold yet: restore it.
  // The read is made directly, not through `useRequest`: that hook answers
  // a repeat of a call still in flight with an error, and an effect that
  // runs again for the same job (a remount) would take it for a lost job.
  useEffect(() => {
    if (!isOpen || !jobId || jobId === loadedJobId || jobId === releasedJobId) {
      return undefined;
    }
    let isCurrent = true;
    void getUnitImportApi({ jobId }).then(([restoredJob, error]) => {
      if (!isCurrent) {
        return;
      }
      if (error) {
        setReleasedJobId(jobId);
        onJobChange(null);
        setUploadMessage(
          error.status === 404 ? JOB_GONE_MESSAGE : importErrorMessage(error),
        );
        return;
      }
      setImportJob(restoredJob);
    });
    return () => {
      isCurrent = false;
    };
    // `onJobChange` changes every render; the ids decide.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, jobId, loadedJobId, releasedJobId]);

  // The platform is still checking or importing: ask again in 2 s.
  const isPending = importJob !== null && isImportJobPending(importJob);
  useEffect(() => {
    if (!isOpen || !isPending || loadedJobId === null) {
      return undefined;
    }
    let isCurrent = true;
    const pollTimer = window.setInterval(() => {
      void getUnitImportApi({ jobId: loadedJobId }).then(([polledJob]) => {
        // A failed poll is tried again on the next turn.
        if (isCurrent && polledJob) {
          setImportJob(polledJob);
        }
      });
    }, POLL_INTERVAL_MILLISECONDS);
    return () => {
      isCurrent = false;
      window.clearInterval(pollTimer);
    };
  }, [isOpen, isPending, loadedJobId]);

  // The check of a file sent here is done: one event with its counts.
  const checkedJob = importJob?.status === "CHECKED" ? importJob : null;
  const checkedJobId = checkedJob?.id ?? null;
  const checkedReadyCount = checkedJob?.ready ?? 0;
  const checkedExistingCount = checkedJob?.existing ?? 0;
  const checkedInvalidCount = checkedJob?.invalid ?? 0;
  useEffect(() => {
    if (checkedJobId !== null && checkedJobId === sentJobId.current) {
      sentJobId.current = null;
      track("unit_import_checked", {
        ready: checkedReadyCount,
        existing: checkedExistingCount,
        invalid: checkedInvalidCount,
      });
    }
  }, [
    checkedJobId,
    checkedReadyCount,
    checkedExistingCount,
    checkedInvalidCount,
  ]);

  // The platform could not read the file: back to the upload with why.
  const hasJobFailed = importJob?.status === "FAILED";
  useEffect(() => {
    if (hasJobFailed) {
      startOver(UNREADABLE_FILE_MESSAGE);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasJobFailed]);

  function startOver(message: string | null) {
    if (jobId) {
      setReleasedJobId(jobId);
      onJobChange(null);
    }
    setImportJob(null);
    setChosenFile(null);
    setImportedCount(null);
    setUploadMessage(message);
  }

  async function sendFile(spreadsheet: File) {
    const fileProblem = importFileProblem(spreadsheet);
    if (fileProblem) {
      setUploadMessage(fileProblem);
      return;
    }
    setUploadMessage(null);
    setChosenFile({ name: spreadsheet.name, sizeBytes: spreadsheet.size });

    const [uploadedFile, uploadError] = await fileUpload.upload(spreadsheet);
    if (uploadError) {
      setChosenFile(null);
      setUploadMessage(importErrorMessage(uploadError));
      return;
    }
    const [createdJob, checkError] = await createImportRequest.makeRequest({
      fileId: uploadedFile.fileId,
      fileName: spreadsheet.name,
    });
    if (checkError) {
      setChosenFile(null);
      setUploadMessage(importErrorMessage(checkError));
      return;
    }
    sentJobId.current = createdJob.id;
    setImportJob(createdJob);
    onJobChange(createdJob.id);
  }

  async function importReadyRows() {
    if (!importJob) {
      return;
    }
    if (commitKey.current?.jobId !== importJob.id) {
      commitKey.current = { jobId: importJob.id, key: crypto.randomUUID() };
    }
    const [commitResponse, error] = await commitRequest.makeRequest({
      jobId: importJob.id,
      idempotencyKey: commitKey.current.key,
    });
    if (error) {
      if (error.code === "IMPORT_NOT_CHECKED") {
        // The check has to run again: read the job and show it afresh.
        commitKey.current = null;
        const [recheckedJob] = await getUnitImportApi({ jobId: importJob.id });
        if (recheckedJob) {
          setImportJob(recheckedJob);
        }
        NotifyWarning(
          "We checked the spreadsheet again. Review it, then import.",
        );
        return;
      }
      NotifyError(importErrorMessage(error));
      return;
    }
    track("unit_import_committed", { imported: commitResponse.imported });
    setImportedCount(commitResponse.imported);
    setImportJob({
      ...importJob,
      status: "IMPORTED",
      imported: commitResponse.imported,
    });
    onImported();
  }

  async function downloadTemplate() {
    const [template, error] = await templateRequest.makeRequest(undefined);
    if (error) {
      NotifyError(
        error.status === 404
          ? IMPORT_NOT_AVAILABLE_MESSAGE
          : "We couldn’t download the template. Try again.",
      );
      return;
    }
    saveFile(template.file, template.fileName);
  }

  function inviteLandlords() {
    navigate("/landlords?modal=invite");
  }

  const isRestoring =
    importJob === null &&
    jobId !== null &&
    jobId !== releasedJobId &&
    !isSending;
  const isImporting =
    commitRequest.isLoading || importJob?.status === "IMPORTING";
  const isImported = importJob?.status === "IMPORTED";
  const activeStep =
    importJob === null
      ? UPLOAD_STEP
      : isImporting || isImported
        ? IMPORT_STEP
        : CHECK_STEP;
  const readyCount = importJob?.ready ?? 0;

  const templateLink = (
    <TextButton
      onClick={() => void downloadTemplate()}
      disabled={templateRequest.isLoading}
      className="inline-flex items-center gap-1.5"
    >
      <ArrowDownTrayIcon className="h-4 w-4" aria-hidden="true" />
      Download the template
    </TextButton>
  );

  const footer = isImported ? (
    <>
      <Button variant="outline" dimension="md" onClick={onClose}>
        Done
      </Button>
      <Button variant="primary" dimension="md" onClick={inviteLandlords}>
        Invite landlords
      </Button>
    </>
  ) : (
    <>
      <Button
        variant="outline"
        dimension="md"
        onClick={onClose}
        disabled={isImporting}
      >
        Cancel
      </Button>
      {activeStep === UPLOAD_STEP ? null : (
        <Button
          variant="primary"
          dimension="md"
          isLoading={isImporting}
          disabled={
            readyCount === 0 || importJob?.status !== "CHECKED" || isImporting
          }
          onClick={() => void importReadyRows()}
        >
          Import {plural(readyCount, "unit")}
        </Button>
      )}
    </>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      isDismissible={!isImporting}
      dimensions="2xl"
      title="Import units"
      description="Upload a spreadsheet with one row per unit. We’ll check it before anything is added."
      footer={footer}
    >
      <Stepper steps={IMPORT_STEPS} activeStepIndex={activeStep} />

      <div className="mt-5 space-y-4">
        {isRestoring ? (
          <SkeletonRows rows={4} label="Loading the import" />
        ) : importJob === null ? (
          <>
            {chosenFile ? (
              <ImportFileRow
                fileName={chosenFile.name}
                rowsTotal={null}
                sizeBytes={chosenFile.sizeBytes}
                progress={{
                  percent: fileUpload.percent,
                  label: fileUpload.isUploading
                    ? "Uploading…"
                    : "Checking your spreadsheet…",
                }}
              />
            ) : (
              <ImportDropzone
                errorMessage={uploadMessage}
                onFileChosen={(spreadsheet) => void sendFile(spreadsheet)}
              />
            )}
            {templateLink}
          </>
        ) : isImporting || isImported ? (
          <ImportResultStep
            importJob={importJob}
            importedCount={
              isImported
                ? (importedCount ?? importJob.imported ?? readyCount)
                : null
            }
          />
        ) : (
          <>
            <ImportFileRow
              fileName={chosenFile?.name ?? importJob.fileName ?? null}
              rowsTotal={importJob.rowsTotal}
              sizeBytes={chosenFile?.sizeBytes ?? importJob.sizeBytes ?? null}
              onReplace={() => startOver(null)}
            />
            <ImportCheckStep importJob={importJob} />
            {templateLink}
          </>
        )}
      </div>
    </Modal>
  );
};

export default ImportUnitsModal;
