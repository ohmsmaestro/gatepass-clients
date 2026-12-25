import { useState } from "react";
import type { ApiError, RequestResult } from "@/api/client/request";
import {
  type FileUploadPurpose,
  type UploadedFile,
  uploadFileApi,
} from "@/api/files";
import { fileProblemOf } from "@/utils/functions/files";

/**
 * Uploads one file to the platform's file store and reports how far it
 * has got: `const fileUpload = useFileUpload("IMPORT")`, then
 * `const [uploadedFile, error] = await fileUpload.upload(file)`. The
 * answer's `fileId` goes into the request that uses the file. The type
 * and size are checked first, so a file the platform would refuse
 * (`FILE_TYPE_NOT_ALLOWED`, `FILE_TOO_LARGE`) is never sent.
 */
export function useFileUpload(purpose: FileUploadPurpose) {
  const [isUploading, setIsUploading] = useState(false);
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState<ApiError | null>(null);

  async function upload(file: File): Promise<RequestResult<UploadedFile>> {
    const fileProblem = fileProblemOf(file, purpose);
    if (fileProblem) {
      setError(fileProblem);
      return [null, fileProblem];
    }
    setIsUploading(true);
    setPercent(0);
    setError(null);
    const result = await uploadFileApi({
      file,
      purpose,
      onProgress: setPercent,
    });
    setError(result[1]);
    setIsUploading(false);
    return result;
  }

  return { upload, isUploading, percent, error };
}
