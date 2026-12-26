import { formatDate } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import { AppText, BottomSheet, Button, useToast } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import { useSignOut } from "../../auth";
import { useCancelAccountClosure } from "../hooks/useYourData";

/**
 * Sign-in during the seven days before a closure: "Your account is set to
 * close on {date}" with "Keep my account"
 * (`DELETE /landlord/account/deletion`) and "Sign out". Not designed.
 *
 * The signal is the platform's: `user.deletionScheduledFor` on the session
 * and on `/auth/me`, so the sheet shows on any phone the person signs in
 * on, not only the one that asked for the closure. It cannot be dismissed
 * without choosing, and goes once `/auth/me` no longer carries the date.
 * Mounted once, above the navigator.
 */
export function PendingClosureSheet() {
  const showToast = useToast();
  const hasSession = useSessionStore(
    (session) =>
      session.status === "signedIn" || session.status === "onboarding",
  );
  const scheduledFor = useSessionStore(
    (session) => session.user?.deletionScheduledFor ?? null,
  );
  const cancelClosure = useCancelAccountClosure();
  const signOut = useSignOut();
  const isBusy = cancelClosure.isPending || signOut.isPending;

  function keepAccount() {
    cancelClosure.mutate(undefined, {
      onSuccess() {
        showToast(copy.yourData.pendingClosure.kept);
      },
      onError(thrownValue) {
        const error = toAppError(thrownValue);
        showToast(
          error.isNetworkError
            ? generalErrorMessage(error)
            : copy.yourData.pendingClosure.failed,
        );
      },
    });
  }

  return (
    <BottomSheet
      isOpen={hasSession && scheduledFor !== null}
      onClose={() => undefined}
      isDismissible={false}
      title={
        scheduledFor
          ? copy.yourData.pendingClosure.title(formatDate(scheduledFor))
          : copy.yourData.pendingClosure.titleNoDate
      }
    >
      <View style={styles.content}>
        <AppText tone="secondary">{copy.yourData.pendingClosure.body}</AppText>
        <Button
          label={copy.yourData.pendingClosure.keep}
          isLoading={cancelClosure.isPending}
          disabled={isBusy}
          onPress={keepAccount}
        />
        <Button
          label={copy.common.signOut}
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
