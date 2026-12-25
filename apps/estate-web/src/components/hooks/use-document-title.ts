import { useEffect } from "react";

/** Browser-tab title in the design's pattern: `Gatepass Estate · Sign in`. */
export function useDocumentTitle(screenTitle: string) {
  useEffect(() => {
    document.title = `Gatepass Estate · ${screenTitle}`;
  }, [screenTitle]);
}
