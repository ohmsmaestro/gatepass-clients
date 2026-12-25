import { useEffect } from "react";
import {
  registerUnsavedForm,
  unregisterUnsavedForm,
} from "@/utils/functions/unsaved-changes";

/**
 * Marks a form as holding unsaved values while `isDirty` is true:
 * `useUnsavedChanges(formik.dirty)`. If the session ends meanwhile, the
 * console warns before it leaves the page instead of dropping the values.
 */
export function useUnsavedChanges(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty) {
      return undefined;
    }
    registerUnsavedForm();
    return unregisterUnsavedForm;
  }, [isDirty]);
}
