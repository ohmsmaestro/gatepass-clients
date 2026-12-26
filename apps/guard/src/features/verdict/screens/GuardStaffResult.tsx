// 79 · Staff pass (GuardStaffResult.dc.html)
import { formatMonthAndYear } from "@gatepass/core";
import { Icon } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useRef, useState } from "react";
import { copy } from "../../../i18n/en";
import { trustedNow } from "../../../services/clock/trustedClock";
import {
  NoteStrip,
  VerdictButton,
  VerdictHero,
  VisitorCard,
} from "../../../ui/verdict/VerdictLayout";
import { VerdictScreen } from "../components/VerdictScreen";
import { StaleStrip } from "../components/StaleStrip";
import { useCheckIn, useDenialLog, useVerdict } from "../hooks/useVerdict";
import {
  scheduleHoursOf,
  visitorInitialsOf,
  visitorNameOf,
  weekdayNameAt,
} from "../model/verdictText";

const HERO_ICON_DIAMETER = 96;

/**
 * Allow for regular staff inside their schedule. With a photo on file the
 * guard confirms the face before "Check in" is enabled; "This isn’t the
 * person" logs a denial and returns to the scanner.
 *
 * The photo itself is not shown yet: the staff-photo prefetcher has its own
 * ticket, so the strip confirms that the guard has looked.
 */
export function GuardStaffResult() {
  const { navigation, verification, goToScanner } = useVerdict();
  const { checkIn, state, isSaving } = useCheckIn();
  const denial = useDenialLog(verification, false);
  const [isFaceConfirmed, setIsFaceConfirmed] = useState(false);
  const openedAt = useRef(trustedNow()).current;

  const pass = verification?.result.pass ?? null;
  if (verification === null || pass === null) {
    return null;
  }
  const hasPhoto = pass.staffPhotoUrl !== null;
  const canCheckIn = !hasPhoto || isFaceConfirmed;

  async function handleCheckIn() {
    if (verification === null) {
      return;
    }
    const summary = await checkIn({
      verification,
      plate: null,
      isIdHeld: false,
    });
    if (summary !== null) {
      navigation.replace("GuardCheckedIn", { summary });
    }
  }

  async function handleNotThePerson() {
    await denial.log("OTHER");
    goToScanner();
  }

  const failureText =
    state === "alreadyCheckedIn"
      ? copy.pass.alreadyCheckedIn
      : state === "failed"
        ? copy.pass.couldNotSave
        : null;

  return (
    <VerdictScreen
      tone="allow"
      closeIcon="chevronLeft"
      closeLabel={copy.pass.backToScanner}
      onClose={goToScanner}
      footer={
        <>
          {failureText ? <NoteStrip tone="amber" text={failureText} /> : null}
          <VerdictButton
            tone="allow"
            label={copy.pass.checkIn}
            isLoading={isSaving}
            isDisabled={!canCheckIn || state === "alreadyCheckedIn"}
            onPress={() => void handleCheckIn()}
          />
          <VerdictButton
            tone="allow"
            kind="outline"
            isCompact
            label={copy.staff.notThePerson}
            isLoading={denial.isLogging}
            onPress={() => void handleNotThePerson()}
          />
        </>
      }
    >
      <VerdictHero
        layout="centred"
        iconDiameter={HERO_ICON_DIAMETER}
        icon={
          <Icon name="person" size={48} color={guardDarkColors.text.primary} />
        }
        word={copy.staff.letIn}
        reason={
          pass.schedule === null
            ? copy.staff.reasonNoSchedule
            : copy.staff.reason(
                weekdayNameAt(openedAt),
                scheduleHoursOf(pass.schedule),
              )
        }
      />
      <StaleStrip />
      <VisitorCard
        avatarText={visitorInitialsOf(pass)}
        avatarTone="neutral"
        avatarImageUri={pass.staffPhotoUrl}
        name={visitorNameOf(pass)}
        line={copy.staff.passLine(
          pass.schedule?.roleLabel ?? null,
          pass.createdAtMilliseconds === null
            ? null
            : formatMonthAndYear(pass.createdAtMilliseconds),
        )}
        tiles={[
          { label: copy.staff.worksFor, value: pass.unitLabel },
          ...(pass.visitsThisMonth === null
            ? []
            : [
                {
                  label: copy.staff.thisMonth,
                  value: copy.staff.visits(pass.visitsThisMonth),
                },
              ]),
        ]}
      >
        {!hasPhoto ? (
          <NoteStrip tone="amber" icon="info" text={copy.staff.noPhoto} />
        ) : isFaceConfirmed ? (
          <NoteStrip tone="green" icon="check" text={copy.staff.photoMatches} />
        ) : (
          <NoteStrip
            tone="amber"
            icon="eye"
            text={copy.staff.checkFace}
            onPress={() => setIsFaceConfirmed(true)}
          />
        )}
      </VisitorCard>
    </VerdictScreen>
  );
}
