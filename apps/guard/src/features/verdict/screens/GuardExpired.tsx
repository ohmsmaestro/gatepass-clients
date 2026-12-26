// 81 · Pass expired (GuardExpired.dc.html)
import { formatTime } from "@gatepass/core";
import { Icon } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useRef } from "react";
import type { VerificationResult } from "../../../domain/verifier/verifier";
import { copy } from "../../../i18n/en";
import { hostCallOf } from "../model/callContext";
import { trustedNow } from "../../../services/clock/trustedClock";
import {
  NoteStrip,
  VerdictButton,
  VerdictHero,
  VisitorCard,
} from "../../../ui/verdict/VerdictLayout";
import { VerdictScreen } from "../components/VerdictScreen";
import { useVerdict } from "../hooks/useVerdict";
import {
  hostFirstNameOf,
  scheduleDaysOf,
  scheduleHoursOf,
  typeLabelOf,
  visitorInitialsOf,
  visitorNameOf,
  weekdayNameAt,
  windowOf,
} from "../model/verdictText";

const HERO_ICON_DIAMETER = 96;

function reasonText(result: VerificationResult, nowMilliseconds: number) {
  const pass = result.pass;
  if (pass === null) {
    return copy.check.cannotConfirm;
  }
  if (result.reason === "OUTSIDE_SCHEDULE" && pass.schedule !== null) {
    return copy.expired.outsideSchedule(
      visitorNameOf(pass),
      scheduleDaysOf(pass.schedule),
      scheduleHoursOf(pass.schedule),
      weekdayNameAt(nowMilliseconds),
      formatTime(nowMilliseconds),
    );
  }
  return copy.expired.ended(
    formatTime(
      // A pass the platform expired early ended when its tombstone says.
      Math.min(
        pass.validUntilMilliseconds,
        result.tombstone?.atMilliseconds ?? pass.validUntilMilliseconds,
      ),
    ),
    formatTime(nowMilliseconds),
  );
}

/**
 * Check for a pass that has ended, and for staff outside their schedule.
 * Leaving the screen logs nothing; the host can be asked to extend the
 * pass, or the visitor is handled as one without a pass.
 */
export function GuardExpired() {
  const { navigation, verification, goToScanner } = useVerdict();
  const openedAt = useRef(trustedNow()).current;

  const result = verification?.result ?? null;
  const pass = result?.pass ?? null;
  if (verification === null || result === null || pass === null) {
    return null;
  }

  return (
    <VerdictScreen
      tone="check"
      closeIcon="chevronLeft"
      closeLabel={copy.pass.backToScanner}
      onClose={goToScanner}
      footer={
        <>
          <VerdictButton
            tone="check"
            label={copy.expired.askToExtend(hostFirstNameOf(pass))}
            onPress={() => {
              const hostCall = hostCallOf(verification);
              if (hostCall !== null) {
                navigation.navigate("GuardCalling", hostCall);
              }
            }}
          />
          <VerdictButton
            tone="check"
            kind="dark"
            label={copy.expired.treatAsNoPass}
            onPress={() =>
              navigation.navigate("GuardWalkIn", {
                prefill: {
                  unitId: pass.unitId,
                  visitorName: pass.guestName,
                },
              })
            }
          />
        </>
      }
    >
      <VerdictHero
        layout="centred"
        iconDiameter={HERO_ICON_DIAMETER}
        icon={
          <Icon name="clock" size={48} color={guardDarkColors.text.primary} />
        }
        word={copy.expired.word}
        reason={reasonText(result, openedAt)}
      />
      <VisitorCard
        avatarText={visitorInitialsOf(pass)}
        avatarTone="amber"
        name={visitorNameOf(pass)}
        line={copy.expired.passLine(
          typeLabelOf(pass),
          copy.pass.people(pass.partySize),
          result.reason === "OUTSIDE_SCHEDULE" && pass.schedule !== null
            ? scheduleHoursOf(pass.schedule)
            : copy.expired.today(windowOf(pass)),
        )}
        tiles={[
          { label: copy.pass.host, value: pass.hostName },
          { label: copy.pass.unit, value: pass.unitLabel },
        ]}
      >
        <NoteStrip tone="amber" text={copy.expired.strip} />
      </VisitorCard>
    </VerdictScreen>
  );
}
