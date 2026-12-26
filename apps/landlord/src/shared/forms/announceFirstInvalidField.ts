import { announce } from "@gatepass/mobile-ui";
import type { FieldErrors, FieldValues } from "react-hook-form";

/** The first message in a form's errors, in the order of its fields. */
function firstErrorMessage(errors: unknown): string | null {
  if (typeof errors !== "object" || errors === null) {
    return null;
  }
  const errorRecord = errors as Record<string, unknown>;
  if (typeof errorRecord.message === "string" && errorRecord.message) {
    return errorRecord.message;
  }
  for (const [fieldName, nestedErrors] of Object.entries(errorRecord)) {
    // `ref` is the input itself, `root` the errors of no one field.
    if (fieldName === "ref" || fieldName === "type") {
      continue;
    }
    const nestedMessage = firstErrorMessage(nestedErrors);
    if (nestedMessage !== null) {
      return nestedMessage;
    }
  }
  return null;
}

/**
 * What a form does when "submit" is pressed with an invalid field
 * (TICKETS LND-105): reads the first error to the screen reader. Pass it
 * as the second argument of `handleSubmit`. The focus itself is moved by
 * react-hook-form, to the first invalid field whose input was given
 * `ref={field.ref}`; a field without a text input (a picker, a date, a
 * choice) keeps the focus where it is and is only announced.
 *
 * ```ts
 * const submit = handleSubmit(save, announceFirstInvalidField);
 * ```
 */
export function announceFirstInvalidField<FormValues extends FieldValues>(
  errors: FieldErrors<FormValues>,
): void {
  const message = firstErrorMessage(errors);
  if (message !== null) {
    announce(message);
  }
}
