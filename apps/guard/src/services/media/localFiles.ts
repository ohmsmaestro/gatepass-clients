import { File } from "expo-file-system";

function toFileUri(localPath: string): string {
  return /^[a-z]+:\/\//i.test(localPath) ? localPath : `file://${localPath}`;
}

/**
 * Deletes one file the camera or the recorder wrote (GRD-124,
 * SYSTEM_DESIGN section 12). Never throws: a file that is already gone,
 * or one the phone will not delete, answers `false` and is caught by the
 * 30-day purge or by Android clearing the cache.
 *
 * `expo-file-system` is part of every Expo build (the `expo` package
 * links it), so naming it as a dependency adds no native module.
 */
export function deleteLocalFile(localPath: string): Promise<boolean> {
  try {
    const localFile = new File(toFileUri(localPath));
    if (localFile.exists) {
      localFile.delete();
    }
    return Promise.resolve(true);
  } catch {
    return Promise.resolve(false);
  }
}
