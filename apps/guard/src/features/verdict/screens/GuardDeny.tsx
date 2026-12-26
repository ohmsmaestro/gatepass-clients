// 77 · Entry denied (GuardDeny.dc.html)
import { formatTime } from "@gatepass/core";
import { Icon } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import type { VerificationResult } from "../../../domain/verifier/verifier";
import { copy } from "../../../i18n/en";
import { hostCallOf } from "../model/callContext";
import { useDeviceStore } from "../../../state/deviceStore";
import {
  DoneBox,
  VerdictButton,
  VerdictHero,
  VisitorCard,
} from "../../../ui/verdict/VerdictLayout";
import { VerdictScreen } from "../components/VerdictScreen";
import { useDenialLog, useVerdict } from "../hooks/useVerdict";
import {
  typeLabelOf,
  visitorInitialsOf,
  visitorNameOf,
} from "../model/verdictText";

const HERO_ICON_DIAMETER = 112;
const DENY_WORD_SIZE = 64;

function reasonText(
  result: VerificationResult,
  thisGate: { id: string; name: string } | null,
): string {
  const unitLabel = result.pass?.unitLabel ?? "";
  switch (result.reason) {
    case "REVOKED":
      return copy.deny.cancelled(
        formatTime(result.tombstone?.atMilliseconds ?? Date.now()),
      );
    case "ALREADY_USED": {
      const visit = result.previousVisit;
      if (visit !== null) {
        return copy.deny.alreadyUsedAt(
          formatTime(visit.checkedInAtMilliseconds),
          visit.gateId !== null && visit.gateId === thisGate?.id
            ? thisGate.name
            : copy.pass.anotherGate,
        );
      }
      return copy.deny.alreadyUsed;
    }
    case "PASS_PAUSED":
      return copy.deny.passPaused(unitLabel);
    case "ACCESS_PAUSED":
      return copy.deny.accessPaused(unitLabel);
    default:
      return copy.deny.ended;
  }
}

/**
 * Deny for a pass that is cancelled, used, paused or ended. The denial is
 * logged exactly once: by "Log denial", by "Call host instead", or by
 * leaving the screen any other way.
 */
export function GuardDeny() {
  const { navigation, verification, goToScanner, wasSuperseded } =
    useVerdict();
  const denial = useDenialLog(verification, true, wasSuperseded);
  const gate = useDeviceStore((device) => device.gate);

  const result = verification?.result ?? null;
  const pass = result?.pass ?? null;
  if (verification === null || result === null || pass === null) {
    return null;
  }
  const people = copy.pass.people(pass.partySize);

  async function handleCallHost() {
    await denial.log();
    const hostCall =
      verification === null
        ? null
        : hostCallOf(verification, { isDenialLogged: true });
    if (hostCall !== null) {
      navigation.navigate("GuardCalling", hostCall);
    }
  }

  return (
    <VerdictScreen
      tone="deny"
      closeIcon="close"
      closeLabel={copy.pass.backToScanner}
      onClose={goToScanner}
      footer={
        denial.loggedAtMilliseconds === null ? (
          <>
            <VerdictButton
              tone="deny"
              label={copy.pass.logDenial}
              isLoading={denial.isLogging}
              onPress={() => void denial.log()}
            />
            <VerdictButton
              tone="deny"
              kind="outline"
              label={copy.deny.callHostInstead}
              onPress={() => void handleCallHost()}
            />
          </>
        ) : (
          <>
            <DoneBox
              text={copy.pass.denialLogged(
                formatTime(denial.loggedAtMilliseconds),
                gate?.name ?? "",
              )}
            />
            <VerdictButton
              tone="deny"
              label={copy.pass.nextVisitor}
              onPress={goToScanner}
            />
          </>
        )
      }
    >
      <VerdictHero
        layout="centred"
        iconDiameter={HERO_ICON_DIAMETER}
        icon={
          <Icon name="close" size={56} color={guardDarkColors.text.primary} />
        }
        word={copy.deny.word}
        wordSize={DENY_WORD_SIZE}
        reason={reasonText(result, gate)}
      />
      <VisitorCard
        avatarText={visitorInitialsOf(pass)}
        avatarTone="red"
        name={visitorNameOf(pass)}
        line={
          result.reason === "REVOKED"
            ? copy.deny.cancelledLine(typeLabelOf(pass), people)
            : copy.deny.passLine(typeLabelOf(pass), people)
        }
        tiles={[
          { label: copy.pass.host, value: pass.hostName },
          { label: copy.pass.unit, value: pass.unitLabel },
        ]}
      />
    </VerdictScreen>
  );
}
