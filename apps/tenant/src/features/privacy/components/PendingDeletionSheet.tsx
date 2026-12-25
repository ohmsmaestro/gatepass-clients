import { formatDate } from "@gatepass/core";
import {
  useDevicePreferencesStore,
  useSessionStore,
} from "@gatepass/mobile-shell";
import {
  AppText,
  BottomSheet,
  Button,
  useToast,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { useSignOut } from "../../auth";
import { useCancelAccountDeletion } from "../hooks/useAccountDeletion";

/**
 * Sign-in during the grace period: "Your account is set to be deleted on
 * {date}" with "Keep my account" (`DELETE /tenant/account/deletion`) and
 * "Sign out". Mounted once in the signed-in tree; it shows itself only
 * when this phone noted a pending deletion for the signed-in account, and
 * cannot be dismissed without choosing. Not designed (TEN-208).
 */
export function PendingDeletionSheet() {
  const showToast = useToast();
  const userId = useSessionStore((session) => session.user?.id);
  const pendingDeletion = useDevicePreferencesStore(
    (preferences) => preferences.pendingAccountDeletion,
  );
  const cancelDeletion = useCancelAccountDeletion();
  const signOut = useSignOut();
  const isPendingForThisAccount =
    pendingDeletion !== null &&
    userId !== undefined &&
    pendingDeletion.userId === userId;

  function keepAccount() {
    cancelDeletion.mutate(undefined, {
      onSuccess() {
        showToast(copy.privacy.pendingDeletion.kept);
      },
      onError(thrownValue) {
        const appError = toAppError(thrownValue);
        showToast(
          appError.isNetworkError
            ? generalErrorMessage(appError)
            : copy.privacy.pendingDeletion.failed,
        );
      },
    });
  }

  const isBusy = cancelDeletion.isPending || signOut.isPending;

  return (
    <BottomSheet
      isOpen={isPendingForThisAccount}
      onClose={() => undefined}
      isDismissible={false}
      title={
        pendingDeletion?.scheduledFor
          ? copy.privacy.pendingDeletion.title(
              formatDate(pendingDeletion.scheduledFor),
            )
          : copy.privacy.pendingDeletion.titleNoDate
      }
    >
      <View style={styles.content}>
        <AppText tone="secondary">{copy.privacy.pendingDeletion.body}</AppText>
        <Button
          label={copy.privacy.pendingDeletion.keep}
          isLoading={cancelDeletion.isPending}
          disabled={isBusy}
          onPress={keepAccount}
        />
        <Button
          label={copy.privacy.pendingDeletion.signOut}
          variant="secondary"
          isLoading={signOut.isPending}
          disabled={isBusy}
          onPress={() => signOut.mutate(undefined)}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12 },
});
