/** not designed: "Upload estate rules", opened from 199 · Settings — Estate & gates (WebSettings.dc.html) */
import { DocumentTextIcon } from "@heroicons/react/24/outline";
import { formatFileSize } from "@gatepass/core";
import { useFormik } from "formik";
import { useState } from "react";
import type { EstateRulesDocument } from "@/api/interfaces/settings";
import { putRulesDocumentApi } from "@/api/settings";
import { useFileUpload } from "@/components/hooks/use-file-upload";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { ProgressBar } from "@/components/ui/progress-bar";
import {
  RULES_TITLE_MAX_LENGTH,
  estateRulesDocumentSchema,
} from "@/schema/estate";
import { fieldErrorsOf } from "@/utils/functions/api-error";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { fileAcceptFor, fileProblemOf } from "@/utils/functions/files";

const FORM_ID = "estate-rules-form";
const FILE_INPUT_ID = "estate-rules-file";
const FILE_ERROR_ID = "estate-rules-file-error";
const RULES_PURPOSE = "ESTATE_RULES";
const PDF_EXTENSION = /\.pdf$/i;
// Proposed copy
const FILE_REQUIRED_MESSAGE = "Choose the PDF to upload.";
// Proposed copy
const FILE_NOT_USABLE_MESSAGE =
  "We couldn’t use that file. Choose the PDF again.";

interface EstateRulesModalProps {
  isOpen: boolean;
  /** The document in force, when this replaces one: its title is kept. */
  currentDocument: EstateRulesDocument | null;
  onClose: () => void;
  onSaved: (rulesDocument: EstateRulesDocument) => void;
}

/** "Palm-Estate-Rules_2026.pdf" → "Palm Estate Rules 2026". */
function titleFromFileName(fileName: string): string {
  return fileName
    .replace(PDF_EXTENSION, "")
    .replace(/[-_]+/g, " ")
    .trim()
    .slice(0, RULES_TITLE_MAX_LENGTH);
}

/**
 * `?modal=rules`: an estate manager chooses a PDF (up to 10 MB) and names
 * it. The file goes to the file store first; the document is published
 * when the title is saved, and replaces the one before it.
 */
const EstateRulesModal = ({
  isOpen,
  currentDocument,
  onClose,
  onSaved,
}: EstateRulesModalProps) => {
  const fileUpload = useFileUpload(RULES_PURPOSE);
  const saveRulesRequest = useRequest(putRulesDocumentApi);
  const [rulesFile, setRulesFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const isReplacing = currentDocument !== null;
  const isSaving = fileUpload.isUploading || saveRulesRequest.isLoading;

  const formik = useFormik({
    initialValues: { title: currentDocument?.title ?? "" },
    enableReinitialize: true,
    validationSchema: estateRulesDocumentSchema,
    async onSubmit(values, formikHelpers) {
      if (!rulesFile) {
        setFileError(FILE_REQUIRED_MESSAGE);
        return;
      }
      const [uploadedFile, uploadError] = await fileUpload.upload(rulesFile);
      if (uploadError) {
        setFileError(uploadError.message);
        return;
      }
      const [rulesDocument, saveError] = await saveRulesRequest.makeRequest({
        fileId: uploadedFile.fileId,
        title: estateRulesDocumentSchema.cast(values).title,
      });
      if (saveError) {
        if (saveError.code === "VALIDATION_FAILED") {
          const { fileId: fileIdError, ...fieldErrors } =
            fieldErrorsOf(saveError);
          formikHelpers.setErrors(fieldErrors);
          if (fileIdError) {
            setFileError(FILE_NOT_USABLE_MESSAGE);
          }
          return;
        }
        NotifyError(
          isAccessDeniedError(saveError)
            ? NO_PERMISSION_MESSAGE
            : saveError.message,
        );
        return;
      }
      // Proposed copy
      NotifySuccess(
        isReplacing ? "Estate rules replaced" : "Estate rules uploaded",
      );
      resetModal();
      onSaved(rulesDocument);
    },
  });

  function resetModal() {
    formik.resetForm();
    setRulesFile(null);
    setFileError(null);
  }

  function closeModal() {
    if (isSaving) {
      return;
    }
    resetModal();
    onClose();
  }

  function chooseFile(chosenFile: File) {
    const fileProblem = fileProblemOf(chosenFile, RULES_PURPOSE);
    if (fileProblem) {
      setRulesFile(null);
      setFileError(fileProblem.message);
      return;
    }
    setRulesFile(chosenFile);
    setFileError(null);
    if (formik.values.title.trim() === "") {
      void formik.setFieldValue("title", titleFromFileName(chosenFile.name));
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      // Proposed copy
      title={isReplacing ? "Replace the estate rules" : "Upload estate rules"}
      // Proposed copy
      description="Landlords can share this document with their tenants. It replaces any rules you uploaded before."
      dimensions="lg"
      footer={
        <>
          <Button
            variant="outline"
            dimension="md"
            onClick={closeModal}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            dimension="md"
            isLoading={isSaving}
            disabled={!(rulesFile && formik.isValid)}
          >
            {/* Proposed copy */}
            {isReplacing ? "Replace rules" : "Upload rules"}
          </Button>
        </>
      }
    >
      <form
        id={FORM_ID}
        onSubmit={formik.handleSubmit}
        className="flex flex-col gap-4"
        noValidate
      >
        <div>
          <div className="rounded-xl border border-line px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded bg-primary-100 text-primary-500">
                <DocumentTextIcon
                  className="h-[18px] w-[18px]"
                  aria-hidden="true"
                />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-semibold text-content">
                  {/* Proposed copy */}
                  {rulesFile ? rulesFile.name : "No file chosen"}
                </p>
                <p className="font-figure text-sm tabular-nums text-content-secondary">
                  {/* Proposed copy */}
                  {rulesFile
                    ? `PDF · ${formatFileSize(rulesFile.size)}`
                    : "PDF, up to 10 MB"}
                </p>
              </div>
              <label
                htmlFor={FILE_INPUT_ID}
                className="cursor-pointer whitespace-nowrap rounded-xs font-semibold text-primary-500 hover:underline focus-within:ring-2 focus-within:ring-focus"
              >
                {/* Proposed copy */}
                {rulesFile ? "Change" : "Choose a file"}
                <input
                  id={FILE_INPUT_ID}
                  type="file"
                  accept={fileAcceptFor(RULES_PURPOSE)}
                  className="sr-only"
                  disabled={isSaving}
                  aria-describedby={fileError ? FILE_ERROR_ID : undefined}
                  onChange={(event) => {
                    const chosenFile = event.target.files?.[0];
                    // The same file can be chosen again after a refusal.
                    event.target.value = "";
                    if (chosenFile) {
                      chooseFile(chosenFile);
                    }
                  }}
                />
              </label>
            </div>
            {fileUpload.isUploading ? (
              <div role="status" className="mt-3">
                <ProgressBar
                  percent={fileUpload.percent}
                  // Proposed copy
                  label="Uploading the document"
                />
              </div>
            ) : null}
          </div>
          {fileError ? (
            <p
              id={FILE_ERROR_ID}
              role="alert"
              className="mt-2 text-sm text-danger-fg"
            >
              {fileError}
            </p>
          ) : null}
        </div>
        <Input
          id="estate-rules-title"
          type="text"
          // Proposed copy
          label="Title"
          dimension="md"
          isRequired
          maxLength={RULES_TITLE_MAX_LENGTH}
          // Proposed copy
          helperText="Shown to landlords and tenants, for example “Palm Estate house rules, 2026”."
          disabled={isSaving}
          {...formik.getFieldProps("title")}
          error={formik.touched.title ? formik.errors.title : undefined}
        />
      </form>
    </Modal>
  );
};

export default EstateRulesModal;
