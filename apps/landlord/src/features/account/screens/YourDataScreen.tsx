// Not designed · Your data: a copy of your data and account closure,
// opened from 142 · Settings (LandlordSettings.dc.html)
import { formatDate } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Card,
  HeaderBar,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  TextField,
  useToast,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { useRequireStepUp } from "../../../shared/stepUp/StepUpProvider";
import { useSignOut } from "../../auth";
import {
  type ClosureBlocker,
  closureBlockersOf,
  useCloseAccount,
  useDataExport,
  useRequestDataExport,
} from "../hooks/useYourData";
import {
  CLOSURE_CONFIRM_WORD,
  closureBlockerMessages,
  dataExportView,
  isClosureConfirmed,
} from "../model/yourData";

/**
 * The two data rights the platform serves for a landlord account (platform
 * SYSTEM_DESIGN section 7.2). The landlord design draws no screen for them
 * (147 section 6 sends them through support), so every word here is
 * proposed.
 *
 * - "Copy of your data": `POST /landlord/privacy/export`, then the state
 *   of the request and, once ready, the PDF and CSV links.
 * - "Close your account": the typed word DELETE, the app PIN, then
 *   `POST /landlord/account/deletion`. A landlord with tenancies that are
 *   invited, active or ending is refused (`DELETION_BLOCKED`,
 *   `ACTIVE_TENANCIES`) and told why. A scheduled closure signs the phone
 *   out; signing in again within the seven days offers to keep the account.
 *
 * Back → 142.
 */
export function YourDataScreen() {
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openSettings);
  const showToast = useToast();
  const isOffline = useWritesDisabledOffline();
  const dataExportQuery = useDataExport();
  const requestDataExport = useRequestDataExport();
  const closeAccount = useCloseAccount();
  const requireStepUp = useRequireStepUp();
  const signOut = useSignOut();
  const [confirmText, setConfirmText] = useState("");
  const [isAskingForPin, setIsAskingForPin] = useState(false);
  const [blockers, setBlockers] = useState<readonly ClosureBlocker[]>([]);

  const isClosing =
    isAskingForPin || closeAccount.isPending || signOut.isPending;

  function requestCopy() {
    requestDataExport.mutate(undefined, {
      onSuccess({ wasAlreadyRequested }) {
        showToast(
          wasAlreadyRequested
            ? copy.yourData.exportAlreadyRequested
            : copy.yourData.exportRequested,
        );
      },
      onError(thrownValue) {
        const error = toAppError(thrownValue);
        showToast(
          error.isNetworkError
            ? copy.states.offlineWrite
            : copy.yourData.exportRequestFailed,
        );
      },
    });
  }

  function openCopy(url: string) {
    Linking.openURL(url).catch(() => showToast(copy.yourData.exportOpenFailed));
  }

  async function askForPin(): Promise<string | null> {
    setIsAskingForPin(true);
    try {
      return await requireStepUp("ACCOUNT_DELETION");
    } finally {
      setIsAskingForPin(false);
    }
  }

  function close(stepUpToken: string, mayAskAgain: boolean) {
    closeAccount.mutate(
      { stepUpToken },
      {
        onSuccess(closure) {
          if (closure.status === "BLOCKED" || closure.blockers.length > 0) {
            setBlockers(closure.blockers);
            return;
          }
          // The platform ended every session: the phone signs out, and the
          // words outlive the screen.
          showToast(
            closure.scheduledFor
              ? copy.yourData.closureScheduled(formatDate(closure.scheduledFor))
              : copy.yourData.closureScheduledNoDate,
          );
          signOut.mutate(undefined);
        },
        onError(thrownValue) {
          const error = toAppError(thrownValue);
          if (error.code === "STEP_UP_REQUIRED" && mayAskAgain) {
            // The token expired on the way: ask for the PIN once more.
            void askForPin().then((newStepUpToken) => {
              if (newStepUpToken !== null) {
                close(newStepUpToken, false);
              }
            });
            return;
          }
          if (error.code === "DELETION_BLOCKED") {
            const refusedBlockers = closureBlockersOf(error);
            setBlockers(
              refusedBlockers.length > 0
                ? refusedBlockers
                : [{ code: error.code, message: error.message }],
            );
            return;
          }
          showToast(
            error.isNetworkError
              ? copy.states.offlineWrite
              : generalErrorMessage(error),
          );
        },
      },
    );
  }

  function startClosing() {
    setBlockers([]);
    void askForPin().then((stepUpToken) => {
      if (stepUpToken !== null) {
        close(stepUpToken, true);
      }
    });
  }

  function renderDataExport() {
    if (dataExportQuery.data === undefined) {
      return dataExportQuery.isError ? (
        <LoadFailedState
          error={dataExportQuery.error}
          onRetryPress={() => void dataExportQuery.refetch()}
          isRetrying={dataExportQuery.isFetching}
        />
      ) : (
        <SkeletonGroup accessibilityLabel={copy.yourData.loading}>
          <SkeletonBlock height={48} shape="card" />
        </SkeletonGroup>
      );
    }
    const view = dataExportView(dataExportQuery.data);
    return (
      <>
        {view.statusLine ? (
          <AppText variant="bodySmall" weight="semiBold">
            {view.statusLine}
          </AppText>
        ) : null}
        {view.links?.pdfUrl ? (
          <Button
            label={copy.yourData.openPdf}
            variant="secondary"
            dimension="medium"
            onPress={() => openCopy(view.links?.pdfUrl ?? "")}
          />
        ) : null}
        {view.links?.csvUrl ? (
          <Button
            label={copy.yourData.openCsv}
            variant="secondary"
            dimension="medium"
            onPress={() => openCopy(view.links?.csvUrl ?? "")}
          />
        ) : null}
        {view.canRequest ? (
          <Button
            label={
              view.links === null
                ? copy.yourData.requestCopy
                : copy.yourData.requestNewCopy
            }
            variant={view.links === null ? "primary" : "link"}
            dimension="medium"
            isLoading={requestDataExport.isPending}
            disabled={isOffline}
            onPress={requestCopy}
          />
        ) : null}
      </>
    );
  }

  return (
    <Screen>
      <HeaderBar
        title={copy.yourData.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      <View style={styles.content}>
        <OfflineWriteNotice />
        <View style={styles.group}>
          <AppText variant="eyebrow" tone="secondary">
            {copy.yourData.exportHeading}
          </AppText>
          <Card>
            <View style={styles.card}>
              <AppText variant="bodySmall" tone="secondary">
                {copy.yourData.exportBody}
              </AppText>
              {renderDataExport()}
            </View>
          </Card>
        </View>
        <View style={styles.group}>
          <AppText variant="eyebrow" tone="secondary">
            {copy.yourData.closureHeading}
          </AppText>
          <Card>
            <View style={styles.card}>
              <AppText variant="bodySmall" tone="secondary">
                {copy.yourData.closureBody}
              </AppText>
              {blockers.length > 0 ? (
                <Banner
                  tone="deny"
                  announce="alert"
                  message={[
                    copy.yourData.blockedTitle,
                    ...closureBlockerMessages(blockers),
                  ].join("\n")}
                />
              ) : null}
              <TextField
                label={copy.yourData.confirmLabel(CLOSURE_CONFIRM_WORD)}
                value={confirmText}
                onChangeText={setConfirmText}
                autoCapitalize="characters"
                autoCorrect={false}
                editable={!isClosing}
              />
              <Button
                label={copy.yourData.closeAccount}
                variant="destructive"
                isLoading={isClosing}
                disabled={!isClosureConfirmed(confirmText) || isOffline}
                onPress={startClosing}
              />
            </View>
          </Card>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  group: { gap: 8 },
  card: { gap: 12 },
});
