import { formatDate } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  BottomSheet,
  Button,
  useToast,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { useSignOut } from "../../auth/shared";
import { useCancelAccountDeletion } from "../hooks/useAccountDeletion";

/**
 * Sign-in during the grace period: "Your account is set to be deleted on
 * {date}" with "Keep my account" (`DELETE /tenant/account/deletion`) and
 * "Sign out". Mounted once in the signed-in tree. The platform says a
 * deletion is waiting with `user.deletionScheduledFor` on the session and
 * on `/auth/me`, so the sheet shows on any phone the person signs in on,
 * and cannot be dismissed without choosing. Not designed (TEN-208).
 */
export function PendingDeletionSheet() {
  const showToast = useToast();
  const deletionScheduledFor = useSessionStore(
    (session) => session.user?.deletionScheduledFor,
  );
  const cancelDeletion = useCancelAccountDeletion();
  const signOut = useSignOut();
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
      isOpen={deletionScheduledFor !== undefined}
      onClose={() => undefined}
      isDismissible={false}
      title={
        deletionScheduledFor
          ? copy.privacy.pendingDeletion.title(
              formatDate(deletionScheduledFor),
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
