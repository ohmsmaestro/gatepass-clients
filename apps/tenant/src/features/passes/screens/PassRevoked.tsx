// 23 · Pass revoked (PassRevoked.dc.html)
import { formatGateCode, formatRelativeDayAndTime } from "@gatepass/core";
import {
  Button,
  type KeyValueRow,
  ResultScreen,
  useCountdown,
  useToast,
} from "@gatepass/mobile-ui";
import { useEffect } from "react";
import { BackHandler } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { openShareSheet } from "../../../lib/externalLinks";
import { useIsOnline } from "../../../lib/connectivity";
import { toAppError } from "../../../lib/errors";
import { useCan } from "../../../lib/access";
import { usePassHome } from "../hooks/usePassHome";
import { useUndoRevokePass } from "../hooks/usePassMutations";
import { usePass } from "../hooks/usePasses";
import { passErrorMessage } from "../model/passErrors";
import { undoDeadline } from "../model/undoWindow";
import { passDisplayName, passGuestFirstName } from "../model/passView";

/**
 * Result after a pass is revoked or an event is ended. The swipe and the
 * Android back button are off, and "Back to passes" returns to the list.
 * For the 10 seconds the platform allows it, "Undo" restores a revoked
 * pass and returns to its detail (PRD Q-12).
 */
export function PassRevoked() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"PassCancelled">();
  const showToast = useToast();
  const passQuery = usePass(route.params?.passId);
  const pass = passQuery.data;
  const isEvent = route.params?.variant === "event" || pass?.type === "EVENT";
  const isOnline = useIsOnline();
  const passHome = usePassHome();
  const canManagePasses = useCan("passes.manage");
  const undoRevoke = useUndoRevokePass();
  const undoSecondsLeft = useCountdown(pass ? undoDeadline(pass) : null);
  const canUndo =
    pass !== undefined && !isEvent && canManagePasses && undoSecondsLeft > 0;

  function undo() {
    if (pass === undefined) {
      return;
    }
    undoRevoke.mutate(pass.id, {
      onSuccess(restoredPass) {
        showToast(copy.passes.cancelled.undone);
        navigation.replace("PassDetail", { passId: restoredPass.id });
      },
      onError(thrownValue) {
        const appError = toAppError(thrownValue);
        showToast(
          appError.code === "PASS_UNDO_WINDOW_PASSED"
            ? copy.passes.detail.undoTooLate
            : passErrorMessage(appError, passHome),
        );
      },
    });
  }

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true,
    );
    return () => subscription.remove();
  }, []);

  // The platform retires the code on revoke; it comes with the route.
  const gateCode =
    route.params?.gateCode ??
    (pass?.gateCode ? formatGateCode(pass.gateCode) : undefined);
  const guestFirstName = pass ? passGuestFirstName(pass) : "";
  const cancelledAt = pass?.event?.endedAt ?? pass?.revokedAt;
  const cancelledText = cancelledAt
    ? formatRelativeDayAndTime(cancelledAt)
    : formatRelativeDayAndTime(new Date());

  const summaryRows: KeyValueRow[] = isEvent
    ? [
        {
          label: copy.passes.cancelled.eventLabel,
          value: pass ? passDisplayName(pass) : "",
        },
        { label: copy.passes.cancelled.endedLabel, value: cancelledText },
        ...(pass?.event
          ? [
              {
                label: copy.passes.cancelled.arrivedLabel,
                value: copy.passes.cancelled.arrivedValue(
                  pass.event.admittedCount,
                  pass.event.guestLimit,
                ),
              },
            ]
          : []),
      ]
    : [
        {
          label: copy.passes.cancelled.guestLabel,
          value: pass ? passDisplayName(pass) : "",
        },
        { label: copy.passes.cancelled.cancelledLabel, value: cancelledText },
        {
          label: copy.passes.cancelled.toldGuestLabel,
          value: copy.passes.cancelled.toldGuestValue,
        },
      ];

  return (
    <ResultScreen
      scheme="light"
      iconName="close"
      tone="deny"
      heading={
        isEvent
          ? copy.passes.cancelled.eventHeading
          : copy.passes.cancelled.heading
      }
      body={
        isEvent
          ? copy.passes.cancelled.eventBody(gateCode)
          : copy.passes.cancelled.body(guestFirstName, gateCode)
      }
      summaryRows={summaryRows.filter((row) => row.value !== "")}
      children={
        canUndo || undoRevoke.isPending ? (
          <Button
            label={copy.passes.cancelled.undo(undoSecondsLeft)}
            variant="secondary"
            isLoading={undoRevoke.isPending}
            disabled={!isOnline}
            onPress={undo}
          />
        ) : undefined
      }
      primaryAction={{
        label: copy.passes.cancelled.backToPasses,
        onPress: () => navigation.navigate("MainTabs", { screen: "Passes" }),
      }}
      secondaryAction={
        !isEvent && guestFirstName
          ? {
              label: copy.passes.cancelled.messageGuest(guestFirstName),
              onPress: () => {
                // Never the pass link: the pass no longer works.
                void openShareSheet(
                  copy.passes.cancelled.message(guestFirstName),
                ).then((wasShown) => {
                  if (!wasShown) {
                    showToast(copy.passes.share.shareFailed);
                  }
                });
              },
            }
          : undefined
      }
    />
  );
}
