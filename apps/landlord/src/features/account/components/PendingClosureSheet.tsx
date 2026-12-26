import { formatDate } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import { AppText, BottomSheet, Button, useToast } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import { useSignOut } from "../../auth";
import {
  isClosureWaiting,
  scheduledClosureDate,
  useAccountClosure,
  useCancelAccountClosure,
} from "../hooks/useYourData";

/**
 * Sign-in during the seven days before a closure: "Your account is set to
 * close on {date}" with "Keep my account"
 * (`DELETE /landlord/account/deletion`) and "Sign out". Not designed.
 *
 * The signal is the platform's: `GET /landlord/account/deletion`
 * (`status: SCHEDULED` with `scheduledFor`), read once the person is
 * signed in, so the sheet shows on any phone they sign in on, not only
 * the one that asked for the closure. Until that answer arrives (or when
 * it cannot be read) `user.deletionScheduledFor` of the session decides.
 * It cannot be dismissed without choosing, and goes once the platform no
 * longer holds a closure. Mounted once, above the navigator.
 */
export function PendingClosureSheet() {
  const showToast = useToast();
  const hasSession = useSessionStore(
    (session) =>
      session.status === "signedIn" || session.status === "onboarding",
  );
  const sessionScheduledFor = useSessionStore(
    (session) => session.user?.deletionScheduledFor ?? null,
  );
  const closure = useAccountClosure(hasSession).data;
  const isWaiting = isClosureWaiting(closure, sessionScheduledFor);
  const scheduledFor = scheduledClosureDate(closure, sessionScheduledFor);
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
      isOpen={hasSession && isWaiting}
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
