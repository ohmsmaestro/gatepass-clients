import { useToast } from "@gatepass/mobile-ui";
import { useEffect } from "react";
import { setAppToastPresenter } from "../lib/appToast";

/** Lets code outside components show toasts (`showAppToast`). Renders nothing. */
export function AppToastBridge() {
  const showToast = useToast();
  useEffect(() => {
    setAppToastPresenter(showToast);
    return () => setAppToastPresenter(null);
  }, [showToast]);
  return null;
}
