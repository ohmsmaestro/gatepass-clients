/**
 * Answers from the modal sheets (CaptureSheet, PlateSheet, ConfirmDialog).
 * Route parameters must be plain values, so a screen that opens a sheet
 * waits here under a key it passes along, and the sheet answers under it.
 * A sheet that is closed without an answer resolves `null`.
 */
const waitingScreens = new Map<string, (result: unknown) => void>();
let lastKeyNumber = 0;

/** A key for one opening of a sheet. */
export function createSheetKey(): string {
  lastKeyNumber += 1;
  return `sheet-${lastKeyNumber}`;
}

export function waitForSheet<Result>(sheetKey: string): Promise<Result | null> {
  return new Promise((resolve) => {
    waitingScreens.set(sheetKey, (result) => resolve(result as Result | null));
  });
}

/** Answers the screen that opened the sheet; later calls for the key do nothing. */
export function finishSheet(
  sheetKey: string | undefined,
  result: unknown,
): void {
  if (sheetKey === undefined) {
    return;
  }
  const resolve = waitingScreens.get(sheetKey);
  waitingScreens.delete(sheetKey);
  resolve?.(result ?? null);
}
