/**
 * When the guard last touched the phone, on the steady clock. The
 * navigator notes every touch; the update rule reads how long the phone has
 * been left alone, and the scanner dims after two idle minutes (GRD-138).
 */
let lastActivityAt = globalThis.performance.now();

const activityListeners = new Set<() => void>();

export function noteGuardActivity(): void {
  lastActivityAt = globalThis.performance.now();
  for (const activityListener of activityListeners) {
    activityListener();
  }
}

/** Called at every touch or code read; returns the unsubscribe function. */
export function onGuardActivity(listener: () => void): () => void {
  activityListeners.add(listener);
  return () => {
    activityListeners.delete(listener);
  };
}

export function millisecondsSinceGuardActivity(): number {
  return globalThis.performance.now() - lastActivityAt;
}
