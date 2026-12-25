import { useCallback, useRef } from "react";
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
  "forGate",
];

interface OverlayOptions {
  /**
   * Companion names this page also uses as list filters (`gateId` on
   * 164 · Gate activity and 172 · Guards & gates): closing the overlay
   * leaves them in the address bar.
   */
  keptParameters?: readonly string[];
}

export function useOverlay(
  parameter: OverlayParameter,
  { keptParameters }: OverlayOptions = {},
) {
  const [searchParameters, setSearchParameters] = useSearchParams();
  // The options are read once: a page does not change its filters.
  const keptParameterNames = useRef(keptParameters ?? []).current;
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
        if (!keptParameterNames.includes(companionName)) {
          nextParameters.delete(companionName);
        }
      }
      return nextParameters;
    });
  }, [parameter, setSearchParameters, keptParameterNames]);

  return { isOpen: value !== null, value, open, close };
}
