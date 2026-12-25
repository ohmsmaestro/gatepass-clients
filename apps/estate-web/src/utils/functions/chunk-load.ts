/**
 * How browsers and the bundler word a page file that could not be loaded.
 * After a release the old files are gone, so a tab opened before it fails
 * this way the first time it opens a page it has not loaded yet.
 */
const CHUNK_LOAD_ERROR_PATTERNS = [
  /Failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /Importing a module script failed/i,
  /Unable to preload CSS/i,
  /Loading (CSS )?chunk [\w-]+ failed/i,
];

export function isChunkLoadError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return (
    error.name === "ChunkLoadError" ||
    CHUNK_LOAD_ERROR_PATTERNS.some((errorPattern) =>
      errorPattern.test(error.message),
    )
  );
}
