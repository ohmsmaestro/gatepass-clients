import { useEffect } from "react";
import { setScreenTitle } from "@/utils/functions/document-title";

/** Browser-tab title in the design's pattern: `Gatepass Estate · Sign in`. */
export function useDocumentTitle(screenTitle: string) {
  useEffect(() => {
    setScreenTitle(screenTitle);
  }, [screenTitle]);
}
