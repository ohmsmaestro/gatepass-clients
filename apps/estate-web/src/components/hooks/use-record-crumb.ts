import { useEffect } from "react";
import { setRecordCrumb } from "@/utils/functions/record-crumb";

/**
 * Names the open record in the breadcrumb and links its list:
 * `useRecordCrumb("Houses & units", "/units", unit?.label)`. Until the
 * record has loaded (`undefined`) the breadcrumb shows the list only.
 */
export function useRecordCrumb(
  listLabel: string,
  listPath: string,
  recordName: string | undefined,
) {
  useEffect(() => {
    setRecordCrumb({ listLabel, listPath, recordName: recordName ?? "" });
    return () => setRecordCrumb(null);
  }, [listLabel, listPath, recordName]);
}
