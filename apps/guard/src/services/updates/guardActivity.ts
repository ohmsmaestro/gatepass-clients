/**
 * When the guard last touched the phone, on the steady clock. The
 * navigator notes every touch; the update rule reads how long the phone has
 * been left alone (ADR-13).
 */
let lastActivityAt = globalThis.performance.now();

export function noteGuardActivity(): void {
  lastActivityAt = globalThis.performance.now();
}

export function millisecondsSinceGuardActivity(): number {
  return globalThis.performance.now() - lastActivityAt;
}
