/**
 * How many open forms hold values that were typed but not saved. Forms
 * report themselves with `useUnsavedChanges`; the session context reads the
 * count before it sends the user to sign-in, because form values are not
 * kept across that redirect.
 */
let unsavedFormCount = 0;

export function registerUnsavedForm() {
  unsavedFormCount += 1;
}

export function unregisterUnsavedForm() {
  unsavedFormCount = Math.max(0, unsavedFormCount - 1);
}

export function hasUnsavedChanges(): boolean {
  return unsavedFormCount > 0;
}
