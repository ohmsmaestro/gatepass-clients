// 61 · Data export requested (DataExport.dc.html)
import { formatDate } from "@gatepass/core";
import {
  useSessionStore,
  useLockedSuccessScreen,
} from "@gatepass/mobile-shell";
import { ResultScreen, useToast } from "@gatepass/mobile-ui";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useDataExport } from "../hooks/useRequestDataExport";

/**
 * Result after "Prepare my data". The link goes to WhatsApp, and to email
 * when the account has one. When the platform already holds a finished
 * export, the words say it is ready instead and its two files
 * (`pdfUrl`, `csvUrl`) can be opened from here; this is also where the
 * `DATA_EXPORT_READY` push lands. The swipe and the Android
 * back button are off; "Back to privacy" returns to 60 (TEN-206).
 */
export function DataExport() {
  const navigation = useTenantNavigation();
  const hasEmail = useSessionStore(
    (session) => (session.user?.email ?? "").length > 0,
  );
  const showToast = useToast();
  // A failed read is ignored: the designed words stand.
  const dataExportQuery = useDataExport();
  const dataExport = dataExportQuery.data;
  const isReady = dataExport?.status === "READY";
  const [isOpeningFile, setOpeningFile] = useState(false);

  /** The links live a few minutes, so the export is read again for a fresh one. */
  async function openFile(file: "pdf" | "csv") {
    if (isOpeningFile) {
      return;
    }
    setOpeningFile(true);
    try {
      const freshExport = (await dataExportQuery.refetch()).data ?? dataExport;
      const fileUrl =
        file === "pdf" ? freshExport?.pdfUrl : freshExport?.csvUrl;
      if (!fileUrl) {
        throw new Error("The export has no file link.");
      }
      await WebBrowser.openBrowserAsync(fileUrl);
    } catch {
      showToast(copy.privacy.dataExport.downloadFailed);
    } finally {
      setOpeningFile(false);
    }
  }
  const backToPrivacy = {
    label: copy.privacy.dataExport.backToPrivacy,
    onPress: () => navigation.popTo("Privacy"),
  };
  const canDownloadPdf = isReady && Boolean(dataExport.pdfUrl);
  const canDownloadCsv = isReady && Boolean(dataExport.csvUrl);
  const downloadActions = [
    ...(canDownloadPdf
      ? [
          {
            label: copy.privacy.dataExport.downloadPdf,
            onPress: () => void openFile("pdf"),
          },
        ]
      : []),
    ...(canDownloadCsv
      ? [
          {
            label: copy.privacy.dataExport.downloadCsv,
            onPress: () => void openFile("csv"),
          },
        ]
      : []),
  ];
  const [primaryAction = backToPrivacy, secondAction, thirdAction] = [
    ...downloadActions,
    backToPrivacy,
  ];

  useLockedSuccessScreen();

  const readyBody = dataExport?.expiresAt
    ? copy.privacy.dataExport.readyBody(formatDate(dataExport.expiresAt))
    : copy.privacy.dataExport.readyBodyNoDate;

  return (
    <ResultScreen
      iconName="document"
      heading={
        isReady
          ? copy.privacy.dataExport.readyHeading
          : copy.privacy.dataExport.heading
      }
      body={
        isReady
          ? readyBody
          : hasEmail
            ? copy.privacy.dataExport.body
            : copy.privacy.dataExport.bodyNoEmail
      }
      summaryRows={[
        {
          label: copy.privacy.dataExport.includesLabel,
          value: copy.privacy.dataExport.includesValue,
        },
        {
          label: copy.privacy.dataExport.formatLabel,
          value: copy.privacy.dataExport.formatValue,
        },
      ]}
      primaryAction={primaryAction}
      secondaryAction={secondAction}
      tertiaryAction={thirdAction}
    />
  );
}
