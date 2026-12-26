// 82 · Pass not valid (GuardInvalid.dc.html)
import { formatGateCode, formatTime } from "@gatepass/core";
import { Icon } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { View } from "react-native";
import type { VerificationResult } from "../../../domain/verifier/verifier";
import { copy } from "../../../i18n/en";
import { hostCallOf } from "../model/callContext";
import { useDeviceStore } from "../../../state/deviceStore";
import {
  ActionTile,
  DoneBox,
  NoteStrip,
  VerdictButton,
  VerdictHero,
  VisitorCard,
  verdictStyles,
} from "../../../ui/verdict/VerdictLayout";
import { VerdictScreen } from "../components/VerdictScreen";
import { useDenialLog, useVerdict } from "../hooks/useVerdict";
import {
  formattedCodeOf,
  typeLabelOf,
  visitorInitialsOf,
  visitorNameOf,
} from "../model/verdictText";

const HERO_ICON_DIAMETER = 96;

function reasonText(
  result: VerificationResult,
  isConfirmedByPlatform: boolean,
): string {
  switch (result.reason) {
    case "REVOKED":
      return copy.invalid.cancelled(
        formatTime(result.tombstone?.atMilliseconds ?? Date.now()),
      );
    case "UNKNOWN_CODE":
      return isConfirmedByPlatform
        ? copy.invalid.unknownCodeConfirmed
        : copy.invalid.unknownCode;
    case "OTHER_ESTATE":
      return copy.invalid.otherEstate;
    case "WATCHLIST_STOP":
      return copy.invalid.watchlistTitle;
    default:
      return copy.invalid.notGenuine;
  }
}

/**
 * Stop: a cancelled code that was typed, a code or pass this phone does not
 * know, a pass for another estate, or a visitor on the watchlist. The
 * denial is logged exactly once, by "Turn away" or by leaving the screen;
 * an unknown typed code is logged with the digits that were typed.
 */
export function GuardInvalid() {
  const { navigation, verification, goToScanner, wasSuperseded } =
    useVerdict();
  const denial = useDenialLog(verification, true, wasSuperseded);
  const gate = useDeviceStore((device) => device.gate);

  const result = verification?.result ?? null;
  if (verification === null || result === null) {
    return null;
  }
  const pass = result.pass;
  const isCancelled = result.reason === "REVOKED";
  const isWatchlistStop = result.reason === "WATCHLIST_STOP";

  async function handleTurnAway() {
    await denial.log();
    goToScanner();
  }

  async function handleCallResident() {
    await denial.log();
    const hostCall =
      verification === null
        ? null
        : hostCallOf(verification, { isDenialLogged: true });
    if (hostCall === null) {
      // No pass, so no host to call: the visitor is one without a pass.
      navigation.navigate("GuardWalkIn");
    } else {
      navigation.navigate("GuardCalling", hostCall);
    }
  }

  async function handleReport() {
    await denial.log();
    navigation.navigate(
      "GuardIncident",
      pass === null
        ? undefined
        : {
            involved: copy.incident.involvedVisit(
              visitorNameOf(pass),
              typeLabelOf(pass),
              pass.unitLabel,
            ),
          },
    );
  }

  return (
    <VerdictScreen
      tone="deny"
      closeIcon="chevronLeft"
      closeLabel={copy.pass.backToScanner}
      onClose={goToScanner}
      footer={
        denial.loggedAtMilliseconds === null ? (
          <VerdictButton
            tone="deny"
            label={copy.invalid.turnAway}
            isLoading={denial.isLogging}
            onPress={() => void handleTurnAway()}
          />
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
          <Icon name="close" size={48} color={guardDarkColors.text.primary} />
        }
        word={copy.invalid.word}
        reason={reasonText(result, verification.verifiedMode === "ONLINE")}
      />
      {pass === null ? (
        <VisitorCard
          name={
            result.codeEntered === null
              ? copy.invalid.unknownPass
              : copy.invalid.codeLine(formatGateCode(result.codeEntered))
          }
        >
          <NoteStrip tone="red" text={copy.invalid.strip} />
        </VisitorCard>
      ) : (
        <VisitorCard
          avatarText={visitorInitialsOf(pass)}
          avatarTone="red"
          name={visitorNameOf(pass)}
          line={
            isCancelled
              ? copy.invalid.cancelledLine(
                  typeLabelOf(pass),
                  formattedCodeOf(pass),
                )
              : copy.deny.passLine(
                  typeLabelOf(pass),
                  copy.pass.people(pass.partySize),
                )
          }
          tiles={[
            isCancelled
              ? {
                  label: copy.invalid.cancelledBy,
                  value:
                    result.tombstone?.byFirstName ?? copy.invalid.theResident,
                }
              : { label: copy.pass.host, value: pass.hostName },
            { label: copy.pass.unit, value: pass.unitLabel },
          ]}
        >
          {isWatchlistStop && result.watchlistEntry ? (
            <NoteStrip
              tone="red"
              icon="warning"
              text={result.watchlistEntry.reason}
            />
          ) : null}
          <NoteStrip
            tone="red"
            text={
              isWatchlistStop
                ? copy.invalid.watchlistStrip
                : copy.invalid.strip
            }
          />
        </VisitorCard>
      )}
      {denial.loggedAtMilliseconds === null && pass !== null ? (
        <View style={verdictStyles.pair}>
          <ActionTile
            label={copy.invalid.callResident}
            icon="call"
            onPress={() => void handleCallResident()}
          />
          <ActionTile
            label={copy.invalid.report}
            icon="warning"
            onPress={() => void handleReport()}
          />
        </View>
      ) : null}
    </VerdictScreen>
  );
}
