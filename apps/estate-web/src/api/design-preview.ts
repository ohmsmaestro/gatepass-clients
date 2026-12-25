import type { ApiError, RequestResult } from "./client/request";

/**
 * Design preview (`VITE_DESIGN_PREVIEW=true`): the console makes no API
 * calls. Endpoint functions answer with the artboards' sample data instead,
 * so every flow can be clicked through without a backend. The flag is a
 * build-time constant, so the sample branches are removed from a
 * production build.
 */
export const IS_DESIGN_PREVIEW = import.meta.env.VITE_DESIGN_PREVIEW === "true";

/** Long enough for the loading state of a button to be seen. */
const DESIGN_PREVIEW_DELAY_MILLISECONDS = 350;

function waitForDesignPreviewDelay(): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, DESIGN_PREVIEW_DELAY_MILLISECONDS);
  });
}

export async function designPreviewResponse<ResponseData>(
  sampleResponse: ResponseData,
): Promise<RequestResult<ResponseData>> {
  await waitForDesignPreviewDelay();
  return [sampleResponse, null];
}

export async function designPreviewError<ResponseData>(
  sampleError: ApiError,
): Promise<RequestResult<ResponseData>> {
  await waitForDesignPreviewDelay();
  return [null, sampleError];
}
