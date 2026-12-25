import { ConfirmSheet, useToast } from "@gatepass/mobile-ui";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { useRequestDataExport } from "../hooks/useRequestDataExport";

interface DataExportConfirmSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * "Prepare a copy of your data?" before 61 · Data export requested
 * (DataExport.dc.html). Used by "Download my data" on 60 and on Me. On
 * success, and when an export is already running, it closes and opens 61.
 * Not designed (TEN-206).
 */
export function DataExportConfirmSheet({
  isOpen,
  onClose,
}: DataExportConfirmSheetProps) {
  const navigation = useTenantNavigation();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const requestDataExport = useRequestDataExport();

  function confirm() {
    if (!isOnline) {
      showToast(copy.common.offline);
      return;
    }
    requestDataExport.mutate(undefined, {
      onSuccess() {
        onClose();
        navigation.navigate("DataExportRequested");
      },
      onError(thrownValue) {
        const appError = toAppError(thrownValue);
        showToast(
          appError.isNetworkError || appError.code === "RATE_LIMITED"
            ? generalErrorMessage(appError)
            : copy.privacy.exportConfirm.failed,
        );
      },
    });
  }

  return (
    <ConfirmSheet
      isOpen={isOpen}
      onClose={onClose}
      title={copy.privacy.exportConfirm.title}
      body={copy.privacy.exportConfirm.body}
      confirmLabel={copy.privacy.exportConfirm.confirm}
      cancelLabel={copy.privacy.exportConfirm.cancel}
      onConfirm={confirm}
      isConfirming={requestDataExport.isPending}
    />
  );
}
