import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

/** The longest edge of an uploaded image, in pixels (TICKETS LND-113, LND-244). */
export const MAXIMUM_IMAGE_EDGE_PIXELS = 2_000;

/** JPEG quality of an image that had to be written again. */
const JPEG_QUALITY = 0.8;

/** What iPhones save photos as; converted to JPEG before upload. */
const HEIC_CONTENT_TYPES: readonly string[] = ["image/heic", "image/heif"];

export function isHeicContentType(contentType: string): boolean {
  return HEIC_CONTENT_TYPES.includes(contentType.toLowerCase());
}

export function isImageContentType(contentType: string): boolean {
  return contentType.toLowerCase().startsWith("image/");
}

export interface PreparedImage {
  localUri: string;
  contentType: string;
  sizeBytes: number;
  /** The file name with the extension of what is uploaded. */
  fileName: string;
}

function withExtension(fileName: string, extension: string): string {
  const baseName = fileName.replace(/\.[A-Za-z0-9]+$/, "");
  return `${baseName}.${extension}`;
}

async function sizeOfLocalFile(localUri: string): Promise<number> {
  const localFile = await fetch(localUri);
  return (await localFile.blob()).size;
}

/**
 * Makes an image ready for upload: one whose longest edge is over 2,000
 * pixels is scaled down to it, and a HEIC photo is written as JPEG (the
 * platform takes PDF, JPG and PNG). A JPG or PNG that is already small
 * enough is left as it is, so it is not compressed twice.
 */
export async function prepareImageForUpload(image: {
  localUri: string;
  contentType: string;
  fileName: string;
  sizeBytes: number | null;
}): Promise<PreparedImage> {
  const isHeic = isHeicContentType(image.contentType);
  const loadedImage = await ImageManipulator.manipulate(
    image.localUri,
  ).renderAsync();
  const longestEdge = Math.max(loadedImage.width, loadedImage.height);
  const isTooWide = longestEdge > MAXIMUM_IMAGE_EDGE_PIXELS;

  if (!isHeic && !isTooWide) {
    return {
      localUri: image.localUri,
      contentType: image.contentType,
      sizeBytes: image.sizeBytes ?? (await sizeOfLocalFile(image.localUri)),
      fileName: image.fileName,
    };
  }

  const imageToSave = isTooWide
    ? await ImageManipulator.manipulate(image.localUri)
        .resize(
          loadedImage.width >= loadedImage.height
            ? { width: MAXIMUM_IMAGE_EDGE_PIXELS }
            : { height: MAXIMUM_IMAGE_EDGE_PIXELS },
        )
        .renderAsync()
    : loadedImage;
  const keepsPng = image.contentType.toLowerCase() === "image/png";
  const savedImage = await imageToSave.saveAsync(
    keepsPng
      ? { format: SaveFormat.PNG }
      : { format: SaveFormat.JPEG, compress: JPEG_QUALITY },
  );
  return {
    localUri: savedImage.uri,
    contentType: keepsPng ? "image/png" : "image/jpeg",
    sizeBytes: await sizeOfLocalFile(savedImage.uri),
    fileName: withExtension(image.fileName, keepsPng ? "png" : "jpg"),
  };
}
