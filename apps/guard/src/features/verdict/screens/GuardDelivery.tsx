// 78 · Delivery pass (GuardDelivery.dc.html)
import { useState } from "react";
import { View } from "react-native";
import { guardDarkColors } from "@gatepass/tokens";
import { gateCache } from "../../../data/repositories/gateCacheRepository";
import { copy } from "../../../i18n/en";
import { logDenial } from "../../../services/gate/gateService";
import { GuardIcon } from "../../../ui/GuardIcon";
import {
  ActionTile,
  NoteStrip,
  VerdictButton,
  VerdictHero,
  VisitorCard,
  verdictStyles,
} from "../../../ui/verdict/VerdictLayout";
import { VerdictScreen } from "../components/VerdictScreen";
import { StaleStrip } from "../components/StaleStrip";
import { WatchlistWarnActions } from "../components/WatchlistWarnActions";
import { useGateCapture } from "../hooks/useGateCapture";
import { useCheckIn, useVerdict } from "../hooks/useVerdict";
import {
  visitorInitialsOf,
  visitorNameOf,
  windowOf,
} from "../model/verdictText";

const HERO_ICON_DIAMETER = 96;

/**
 * Allow for a delivery pass. The rider's ID can be held at the gate and the
 * plate noted; "Check in" starts the estate's delivery limit and opens 83.
 */
export function GuardDelivery() {
  const { navigation, verification, goToScanner, replaceWith } = useVerdict();
  const { checkIn, state, isSaving } = useCheckIn();
  const [isIdHeld, setIsIdHeld] = useState(false);
  const capture = useGateCapture(navigation, verification, replaceWith);
  const { plate, plateWarning } = capture;
  const [isDenying, setIsDenying] = useState(false);
  const [limitMinutes] = useState(
    () => gateCache.rules().deliveryLimitMinutes,
  );

  const pass = verification?.result.pass ?? null;
  if (verification === null || pass === null) {
    return null;
  }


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
    const summary = await checkIn({
      verification,
      plate,
      isIdHeld,
      plateWatchlistEntryId: plateWarning?.id ?? null,
    });
    if (summary !== null) {
      navigation.replace("GuardCheckedIn", { summary });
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
      closeIcon="chevronLeft"
      closeLabel={copy.pass.backToScanner}
      onClose={goToScanner}
      footer={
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
              label={copy.delivery.checkIn(limitMinutes)}
              isLoading={isSaving}
              isDisabled={state === "alreadyCheckedIn"}
              onPress={() => void handleCheckIn()}
            />
          )}
        </>
      }
    >
      <VerdictHero
        layout="centred"
        iconDiameter={HERO_ICON_DIAMETER}
        icon={
          <GuardIcon
            name="truck"
            size={48}
            color={guardDarkColors.text.primary}
          />
        }
        word={copy.delivery.letIn}
        reason={copy.delivery.reason(pass.unitLabel, limitMinutes)}
      />
      <StaleStrip />
      <VisitorCard
        title={copy.delivery.cardTitle}
        avatarText={visitorInitialsOf(pass)}
        avatarTone="amber"
        name={visitorNameOf(pass)}
        line={copy.delivery.passLine(pass.company, windowOf(pass))}
        tiles={[
          { label: copy.pass.host, value: pass.hostName },
          { label: copy.pass.unit, value: pass.unitLabel },
        ]}
      >
        <NoteStrip tone="amber" text={copy.delivery.idStrip} />
        {plateWarning ? (
          <NoteStrip
            tone="amber"
            icon="warning"
            text={copy.pass.watchlistWarn(plateWarning.reason)}
          />
        ) : null}
      </VisitorCard>
      <View style={verdictStyles.pair}>
        <ActionTile
          label={copy.delivery.holdId}
          icon={isIdHeld ? "check" : "card"}
          isOn={isIdHeld}
          onPress={() => setIsIdHeld((wasHeld) => !wasHeld)}
        />
        <ActionTile
          label={copy.delivery.plate}
          value={plate ?? undefined}
          isOn={plate !== null}
          onPress={() => void capture.openPlate()}
        />
      </View>
    </VerdictScreen>
  );
}
