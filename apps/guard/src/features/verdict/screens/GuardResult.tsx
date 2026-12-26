// 75 · Pass valid (GuardResult.dc.html)
import { formatTime } from "@gatepass/core";
import { Icon } from "@gatepass/mobile-ui";
import { useState } from "react";
import { View } from "react-native";
import { copy } from "../../../i18n/en";
import {
  type CheckedInSummary,
  logDenial,
} from "../../../services/gate/gateService";
import { useSyncStatus } from "../../../services/sync/useSyncStatus";
import {
  DoneBox,
  NoteStrip,
  PillAction,
  VerdictButton,
  VerdictHero,
  VisitorCard,
  verdictBackground,
  verdictStyles,
} from "../../../ui/verdict/VerdictLayout";
import { VerdictScreen } from "../components/VerdictScreen";
import { WatchlistWarnActions } from "../components/WatchlistWarnActions";
import { useGateCapture } from "../hooks/useGateCapture";
import { useCheckIn, useVerdict } from "../hooks/useVerdict";
import {
  formattedCodeOf,
  hostFirstNameOf,
  verifySecondsText,
  visitorInitialsOf,
  visitorNameOf,
} from "../model/verdictText";

const HERO_ICON_DIAMETER = 56;

/**
 * Allow for a valid guest pass. "Check in" saves the entry and shows the
 * confirmation in place; the screen then offers only "Next visitor".
 * A plate that is on the watchlist with `STOP` opens 82 instead; with
 * `WARN` the check-in waits for "Resident says let in". The photo and the
 * plate are optional and work with no signal: the photo queues.
 */
export function GuardResult() {
  const { navigation, verification, goToScanner, replaceWith } = useVerdict();
  const { checkIn, state, isSaving } = useCheckIn();
  const syncStatus = useSyncStatus();
  const capture = useGateCapture(navigation, verification, replaceWith);
  const { plate, plateWarning, photoMediaId } = capture;
  const [isDenying, setIsDenying] = useState(false);
  const [summary, setSummary] = useState<CheckedInSummary | null>(null);

  const pass = verification?.result.pass ?? null;
  if (verification === null || pass === null) {
    return null;
  }
  const seconds = verifySecondsText(verification.verifyMilliseconds);

  async function handleDeny() {
    if (verification === null || isDenying) {
      return;
    }
    setIsDenying(true);
    // The plate matched the watchlist and the guard refused entry.
    await logDenial(verification, "WATCHLIST_STOP");
    goToScanner();
  }

  function handleCallResident() {
    if (verification === null || pass === null) {
      return;
    }
    navigation.navigate("GuardCalling", {
      target: "PRIMARY",
      calleeName: pass.hostName,
      unitId: pass.unitId,
      unitLabel: pass.unitLabel,
      verification,
      visitorName: visitorNameOf(pass),
      reasonText: copy.watchlist.title,
      ...(plate === null ? {} : { plate }),
      ...(plateWarning === null
        ? {}
        : { plateWatchlistEntryId: plateWarning.id }),
    });
  }

  async function handleCheckIn() {
    if (verification === null) {
      return;
    }
    const checkedIn = await checkIn({
      verification,
      plate,
      isIdHeld: false,
      plateWatchlistEntryId: plateWarning?.id ?? null,
      photoMediaId,
    });
    if (checkedIn !== null) {
      setSummary(checkedIn);
    }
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
      closeIcon="close"
      closeLabel={copy.pass.backToScanner}
      onClose={goToScanner}
      badge={
        verification.verifiedMode === "ONLINE"
          ? copy.result.verifiedOnline(seconds)
          : copy.result.verifiedOffline(seconds)
      }
      footer={
        summary === null ? (
          <>
            {failureText ? <NoteStrip tone="amber" text={failureText} /> : null}
            {capture.isWaitingForResident ? (
              <WatchlistWarnActions
                onCallResident={handleCallResident}
                onResidentSaysLetIn={capture.clearWarning}
                onDeny={() => void handleDeny()}
                isDenying={isDenying}
              />
            ) : (
              <VerdictButton
                tone="allow"
                label={copy.pass.checkIn}
                isLoading={isSaving}
                isDisabled={state === "alreadyCheckedIn"}
                onPress={() => void handleCheckIn()}
              />
            )}
          </>
        ) : (
          <>
            <DoneBox
              text={
                summary.wasOffline
                  ? copy.result.checkedInOffline(
                      formatTime(summary.checkedInAtMilliseconds),
                      hostFirstNameOf(pass),
                    )
                  : copy.result.checkedIn(
                      formatTime(summary.checkedInAtMilliseconds),
                      hostFirstNameOf(pass),
                    )
              }
            />
            <VerdictButton
              tone="allow"
              label={copy.pass.nextVisitor}
              onPress={goToScanner}
            />
          </>
        )
      }
    >
      <VerdictHero
        layout="left"
        iconDiameter={HERO_ICON_DIAMETER}
        isIconSolid
        icon={
          <Icon
            name="check"
            size={30}
            strokeWidth={3}
            color={verdictBackground("allow")}
          />
        }
        word={copy.result.allow}
        reason={copy.result.validGuestToday}
      />
      {syncStatus.isCacheStale ? (
        <NoteStrip
          tone="amber"
          icon="warning"
          text={copy.pass.staleStrip(
            syncStatus.lastSyncAtMilliseconds === null
              ? null
              : formatTime(syncStatus.lastSyncAtMilliseconds),
          )}
        />
      ) : null}
      <VisitorCard
        title={copy.result.cardTitle}
        avatarText={visitorInitialsOf(pass)}
        name={visitorNameOf(pass)}
        line={copy.result.guestLine(pass.partySize)}
        codeChip={formattedCodeOf(pass)}
        rows={[
          { label: copy.pass.host, value: pass.hostName },
          { label: copy.pass.unit, value: pass.unitLabel },
          {
            label: copy.result.timeWindow,
            value: copy.result.until(formatTime(pass.validUntilMilliseconds)),
          },
        ]}
      >
        {pass.note ? (
          <NoteStrip tone="amber" text={copy.result.noteFromHost(pass.note)} />
        ) : null}
        {plateWarning ? (
          <NoteStrip
            tone="amber"
            icon="warning"
            text={copy.pass.watchlistWarn(plateWarning.reason)}
          />
        ) : null}
      </VisitorCard>
      {summary === null ? (
        <View style={verdictStyles.pair}>
          <PillAction
            label={copy.result.addPhoto}
            icon={photoMediaId === null ? "image" : "check"}
            isFilled={photoMediaId !== null}
            onPress={() => void capture.openPhoto()}
          />
          <PillAction
            label={plate ?? copy.result.addPlate}
            isFilled={plate !== null}
            onPress={() => void capture.openPlate()}
          />
        </View>
      ) : null}
    </VerdictScreen>
  );
}
