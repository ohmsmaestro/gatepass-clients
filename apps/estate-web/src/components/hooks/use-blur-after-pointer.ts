import { useCallback, useEffect, useRef } from "react";
import type { FocusEvent } from "react";

type BlurHandler = (event: FocusEvent<HTMLInputElement>) => void;

/**
 * Postpones a field's blur handling until the pointer press that caused the
 * blur has finished. A field error that appears on blur moves the layout;
 * if it appeared between the press and the release, the link or button
 * under the pointer would move away and the click would be lost. Blurs
 * caused by the keyboard are handled at once.
 */
export function useBlurAfterPointer() {
  const isPointerDown = useRef(false);
  const blursWaitingForRelease = useRef<Array<() => void>>([]);

  useEffect(() => {
    function notePointerDown() {
      isPointerDown.current = true;
    }

    function runWaitingBlurs() {
      isPointerDown.current = false;
      const waitingBlurs = blursWaitingForRelease.current;
      blursWaitingForRelease.current = [];
      // The click event follows the release in the same task; the blur
      // handlers run in the next one, after the click has been delivered.
      window.setTimeout(() => {
        waitingBlurs.forEach((runBlur) => runBlur());
      }, 0);
    }

    document.addEventListener("pointerdown", notePointerDown, true);
    document.addEventListener("pointerup", runWaitingBlurs, true);
    document.addEventListener("pointercancel", runWaitingBlurs, true);
    return () => {
      document.removeEventListener("pointerdown", notePointerDown, true);
      document.removeEventListener("pointerup", runWaitingBlurs, true);
      document.removeEventListener("pointercancel", runWaitingBlurs, true);
    };
  }, []);

  /** Wraps a blur handler such as Formik's `handleBlur`. */
  return useCallback(
    (handleBlur: BlurHandler): BlurHandler =>
      (event) => {
        if (isPointerDown.current) {
          blursWaitingForRelease.current.push(() => handleBlur(event));
          return;
        }
        handleBlur(event);
      },
    [],
  );
}
