import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Query parameters that hold overlay state. An overlay is a state of the
 * page that owns it (`/guards?drawer=add-guard`), never a separate route,
 * so it is linkable and closes with the browser's Back button.
 */
export type OverlayParameter =
  "modal" | "drawer" | "panel" | "visit" | "assign";

/** Parameters that only prefill an overlay and are removed with it. */
const COMPANION_PARAMETERS = [
  "visitId",
  "incidentId",
  "gateId",
  "unitId",
  "job",
  "guardId",
  "deviceId",
  "inviteId",
  "memberId",
];

export function useOverlay(parameter: OverlayParameter) {
  const [searchParameters, setSearchParameters] = useSearchParams();
  const value = searchParameters.get(parameter);

  const open = useCallback(
    (overlayValue: string, companions: Record<string, string> = {}) => {
      setSearchParameters((currentParameters) => {
        const nextParameters = new URLSearchParams(currentParameters);
        nextParameters.set(parameter, overlayValue);
        for (const [companionName, companionValue] of Object.entries(
          companions,
        )) {
          nextParameters.set(companionName, companionValue);
        }
        return nextParameters;
      });
    },
    [parameter, setSearchParameters],
  );

  const close = useCallback(() => {
    setSearchParameters((currentParameters) => {
      const nextParameters = new URLSearchParams(currentParameters);
      nextParameters.delete(parameter);
      for (const companionName of COMPANION_PARAMETERS) {
        nextParameters.delete(companionName);
      }
      return nextParameters;
    });
  }, [parameter, setSearchParameters]);

  return { isOpen: value !== null, value, open, close };
}
