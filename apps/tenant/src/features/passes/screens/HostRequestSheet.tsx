// Not designed (G-12) · Host-request sheet, opened over 22 · Pass detail (PassDetail.dc.html) by a guard's "ask host" push
import { firstNameOf, formatTime } from "@gatepass/core";
import {
  Banner,
  BottomSheetPanel,
  Button,
  SkeletonBlock,
  SkeletonGroup,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { toAppError } from "../../../lib/errors";
import { usePassHome } from "../hooks/usePassHome";
import {
  useAnswerHostRequest,
  useExtendPass,
} from "../hooks/usePassMutations";
import { usePass } from "../hooks/usePasses";
import { passErrorMessage } from "../model/passErrors";
import { type PassDetail, passGuestFirstName } from "../model/passView";

const hostRequestCopy = copy.staffAndEventPasses.hostRequest;

type HostRequestKind = "EARLY" | "EXPIRED";

/** The guard's newest ask on the pass, if the activity carries one. */
function latestAsk(pass: PassDetail) {
  return [...pass.activity]
    .filter(
      (activity) =>
        activity.type === "ALLOW_EARLY_ASKED" ||
        activity.type === "EXTEND_ASKED",
    )
    .sort(
      (firstActivity, secondActivity) =>
        Date.parse(secondActivity.at) - Date.parse(firstActivity.at),
    )[0];
}

/**
 * A guard asks the host about a guest at the gate (TEN-161). Early
 * arrival: "Let in now" moves the start to now, "Not yet" refuses. Ended
 * pass: "+1 hour" extends it, "No" refuses. The sheet closes after an
 * answer; a refused answer is explained in the sheet.
 */
export function HostRequestSheet() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"HostRequestSheet">();
  const passId = route.params?.passId;
  const passQuery = usePass(passId);
  const passHome = usePassHome();
  const answerRequest = useAnswerHostRequest();
  const extendPass = useExtendPass();
  const [problem, setProblem] = useState<string | null>(null);
  const [chosenAnswer, setChosenAnswer] = useState<"accept" | "refuse" | null>(
    null,
  );

  const pass = passQuery.data;
  const isBusy = answerRequest.isPending || extendPass.isPending;
  const close = () => navigation.goBack();

  if (pass === undefined) {
    return (
      <BottomSheetPanel onClose={close}>
        {passQuery.isError ? (
          <LoadFailedState
            error={passQuery.error}
            onRetryPress={() => void passQuery.refetch()}
            isRetrying={passQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={hostRequestCopy.loadingLabel}>
            <SkeletonBlock height={140} shape="card" />
          </SkeletonGroup>
        )}
      </BottomSheetPanel>
    );
  }

  const ask = latestAsk(pass);
  const kind: HostRequestKind =
    route.params?.kind ??
    (ask?.type === "EXTEND_ASKED" ||
    Date.parse(pass.validUntil) <= Date.now()
      ? "EXPIRED"
      : "EARLY");
  const guestFirstName = passGuestFirstName(pass);
  const guardName =
    ask?.meta.guardFirstName ??
    (ask?.actorType === "GUARD" ? (ask.actorName ?? undefined) : undefined);

  const answerHandlers = {
    onSuccess: close,
    onError(thrownValue: unknown) {
      setProblem(passErrorMessage(toAppError(thrownValue), passHome));
    },
  };

  function accept(openPass: PassDetail) {
    setProblem(null);
    setChosenAnswer("accept");
    if (kind === "EXPIRED") {
      extendPass.mutate(openPass.id, answerHandlers);
    } else {
      answerRequest.mutate(
        { passId: openPass.id, answer: "ALLOW_NOW" },
        answerHandlers,
      );
    }
  }

  function refuse(openPass: PassDetail) {
    setProblem(null);
    setChosenAnswer("refuse");
    answerRequest.mutate(
      { passId: openPass.id, answer: "DECLINE" },
      answerHandlers,
    );
  }

  return (
    <BottomSheetPanel
      title={
        kind === "EXPIRED"
          ? hostRequestCopy.expiredTitle(
              guestFirstName,
              formatTime(pass.validUntil),
            )
          : hostRequestCopy.earlyTitle(
              guardName ? firstNameOf(guardName) : undefined,
              ask?.meta.gateName ?? pass.gateName ?? undefined,
              guestFirstName,
            )
      }
      onClose={close}
      isDismissible={!isBusy}
    >
      <View style={styles.content}>
        {problem ? (
          <Banner tone="deny" announce="alert" message={problem} />
        ) : null}
        <Button
          label={
            kind === "EXPIRED"
              ? hostRequestCopy.plusOneHour
              : hostRequestCopy.letInNow
          }
          isLoading={isBusy && chosenAnswer === "accept"}
          disabled={isBusy}
          onPress={() => accept(pass)}
        />
        <Button
          label={
            kind === "EXPIRED" ? hostRequestCopy.no : hostRequestCopy.notYet
          }
          variant="secondary"
          dimension="medium"
          isLoading={isBusy && chosenAnswer === "refuse"}
          disabled={isBusy}
          onPress={() => refuse(pass)}
        />
      </View>
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, paddingBottom: 8 },
});
