// 76 · Check ID (GuardCheck.dc.html)
import {
  firstNameOf,
  formatDayDateAndTime,
  formatGateCode,
  formatTime,
  lagosDayKey,
} from "@gatepass/core";
import { Icon } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useEffect, useRef, useState } from "react";
import { gateDesk } from "../../../data/repositories/gateDeskRepository";
import type { VerificationResult } from "../../../domain/verifier/verifier";
import { copy } from "../../../i18n/en";
import { hostCallOf } from "../model/callContext";
import { trustedNow } from "../../../services/clock/trustedClock";
import {
  type GateVerification,
  verifyScannedText,
  verifyTypedCode,
} from "../../../services/gate/gateService";
import { onHostAnswer } from "../../../services/realtime/hostAnswers";
import { requestSync } from "../../../services/sync/syncEngine";
import {
  DoneBox,
  NoteStrip,
  VerdictButton,
  VerdictHero,
  VisitorCard,
} from "../../../ui/verdict/VerdictLayout";
import { VerdictScreen } from "../components/VerdictScreen";
import { askHostToAllowEarly, canAskHostOnline } from "../hooks/useAskHost";
import {
  useCheckIn,
  useDenialLog,
  useIsOnline,
  useVerdict,
} from "../hooks/useVerdict";
import {
  hostFirstNameOf,
  typeLabelOf,
  visitorInitialsOf,
  visitorNameOf,
  windowOf,
} from "../model/verdictText";

const HERO_ICON_DIAMETER = 112;
const CHECK_WORD_SIZE = 64;
/** Assumption of SYSTEM_DESIGN section 7.6: the host has 90 seconds. */
const HOST_ANSWER_WAIT_MILLISECONDS = 90_000;
const HOST_ANSWER_POLL_MILLISECONDS = 5_000;
const MILLISECONDS_PER_MINUTE = 60_000;

type AskState = "idle" | "asking" | "allowed" | "declined" | "noAnswer";

/**
 * The gate a pass is tied to, as the guard says it: its name ("Gate 2")
 * when the phone knows the estate's gates, otherwise "another gate". The
 * two-letter tag ("G2") is never shown: it means nothing at the gate.
 */
function otherGateNameOf(gateTag: string | null): string {
  if (gateTag === null) {
    return copy.pass.anotherGate;
  }
  return gateDesk.gateNameForTag(gateTag) ?? copy.pass.anotherGate;
}

function reasonText(result: VerificationResult, nowMilliseconds: number) {
  const pass = result.pass;
  switch (result.reason) {
    case "NOT_YET_VALID":
      return pass === null
        ? copy.check.cannotConfirm
        : copy.check.early(
            // A pass for another day names the day: "Sun 27 Dec, 4:00 pm".
            lagosDayKey(pass.validFromMilliseconds) ===
              lagosDayKey(nowMilliseconds)
              ? formatTime(pass.validFromMilliseconds)
              : formatDayDateAndTime(pass.validFromMilliseconds),
            copy.check.earlyBy(
              Math.max(
                1,
                Math.round(
                  (pass.validFromMilliseconds - nowMilliseconds) /
                    MILLISECONDS_PER_MINUTE,
                ),
              ),
            ),
          );
    case "LIMIT_REACHED":
      return copy.check.eventFull(
        pass?.event?.name ?? copy.check.thisEvent,
        result.eventAdmitted ?? pass?.event?.admitted ?? 0,
        pass?.event?.guestLimit ?? 0,
      );
    case "OTHER_GATE":
      return copy.check.otherGate(otherGateNameOf(pass?.gateTag ?? null));
    case "RESERVED_CODE":
      return copy.check.notSynced;
    case "CLOCK_DOUBT":
      return copy.check.clockDoubt;
    case "WATCHLIST_WARN":
      return copy.pass.watchlistWarn(result.watchlistEntry?.reason ?? "");
    default:
      return copy.check.cannotConfirm;
  }
}

/**
 * Every Check outcome that is not an ended pass: an early guest, a full
 * event, a pass for another gate, a pass this phone cannot confirm, a
 * clock in doubt, a watchlist warning. Backing out logs nothing; "Deny
 * entry" logs the denial once and returns to the scanner.
 *
 * For an early guest the host can be asked. The answer arrives as a pass
 * with a higher version through sync (and as `pass.host_answer` once the
 * realtime client exists); the done box shows only when the local verifier
 * now says Allow.
 */
export function GuardCheck() {
  const { navigation, verification, goToScanner, replaceWith } = useVerdict();
  const denial = useDenialLog(verification, false);
  const { checkIn, isSaving } = useCheckIn();
  const isOnline = useIsOnline();
  const [askState, setAskState] = useState<AskState>("idle");
  const [allowedVerification, setAllowedVerification] =
    useState<GateVerification | null>(null);
  const openedAt = useRef(trustedNow()).current;

  const result = verification?.result ?? null;
  const pass = result?.pass ?? null;
  const passId = pass?.id ?? null;

  useEffect(() => {
    if (askState !== "asking" || verification === null || passId === null) {
      return;
    }
    let isCurrent = true;
    async function verifyAgain() {
      if (verification === null) {
        return;
      }
      await requestSync("userRequest");
      const fresh =
        verification.scannedToken !== null
          ? await verifyScannedText(verification.scannedToken)
          : verification.result.codeEntered !== null
            ? await verifyTypedCode(verification.result.codeEntered)
            : null;
      if (isCurrent && fresh !== null && fresh.result.verdict === "ALLOW") {
        setAllowedVerification(fresh);
        setAskState("allowed");
      }
    }
    const pollTimer = setInterval(
      () => void verifyAgain(),
      HOST_ANSWER_POLL_MILLISECONDS,
    );
    const waitTimer = setTimeout(() => {
      if (isCurrent) {
        setAskState("noAnswer");
      }
    }, HOST_ANSWER_WAIT_MILLISECONDS);
    const stopListening = onHostAnswer((answeredPassId, answer) => {
      if (answeredPassId !== passId || !isCurrent) {
        return;
      }
      if (answer === "DECLINED") {
        setAskState("declined");
      } else {
        void verifyAgain();
      }
    });
    return () => {
      isCurrent = false;
      clearInterval(pollTimer);
      clearTimeout(waitTimer);
      stopListening();
    };
  }, [askState, verification, passId]);

  if (verification === null || result === null) {
    return null;
  }
  const hostFirstName = pass === null ? "" : hostFirstNameOf(pass);
  const canAskHost =
    result.reason === "NOT_YET_VALID" &&
    pass !== null &&
    pass.isCached &&
    isOnline &&
    canAskHostOnline();
  /** The guard may let the visitor in here on their own judgment. */
  const canLetInHere =
    pass !== null &&
    (result.reason === "OTHER_GATE" || result.reason === "WATCHLIST_WARN");

  async function handleAskHost() {
    if (passId === null) {
      return;
    }
    setAskState("asking");
    if (!(await askHostToAllowEarly(passId))) {
      // The ask did not reach the platform: the guard calls instead.
      setAskState("noAnswer");
    }
  }

  async function handleDeny() {
    await denial.log();
    goToScanner();
  }

  async function handleCheckInAfterAllow() {
    if (allowedVerification === null) {
      return;
    }
    if (allowedVerification.result.screen !== "GuardResult") {
      // Deliveries, staff and events have their own steps before check-in.
      replaceWith(allowedVerification.result.screen, allowedVerification);
      return;
    }
    const summary = await checkIn({
      verification: allowedVerification,
      plate: null,
      isIdHeld: false,
    });
    if (summary !== null) {
      navigation.replace("GuardCheckedIn", { summary });
    }
  }

  function handleLetInHere() {
    if (verification === null || pass === null) {
      return;
    }
    // The verdict stays Check in the event's trace: the guard decided.
    const allowScreen = {
      GUEST: "GuardResult",
      DELIVERY: "GuardDelivery",
      STAFF: "GuardStaffResult",
      EVENT: "GuardEvent",
    } as const;
    replaceWith(allowScreen[pass.type], verification);
  }

  const callHostButton = (
    <VerdictButton
      tone="check"
      label={copy.pass.callHost}
      onPress={() => {
        const hostCall = hostCallOf(verification);
        if (hostCall === null) {
          navigation.navigate("GuardWalkIn");
        } else {
          navigation.navigate("GuardCalling", hostCall);
        }
      }}
    />
  );
  const denyButton = (
    <VerdictButton
      tone="check"
      kind="outline"
      label={copy.pass.denyEntry}
      isLoading={denial.isLogging}
      onPress={() => void handleDeny()}
    />
  );

  let footer;
  if (askState === "allowed" && allowedVerification !== null) {
    footer = (
      <>
        <DoneBox
          text={copy.check.allowed(
            hostFirstName,
            firstNameOf(pass === null ? "" : visitorNameOf(pass)),
          )}
        />
        <VerdictButton
          tone="check"
          label={copy.pass.checkIn}
          isLoading={isSaving}
          onPress={() => void handleCheckInAfterAllow()}
        />
        <VerdictButton
          tone="check"
          kind="outline"
          isCompact
          label={copy.pass.nextVisitor}
          onPress={goToScanner}
        />
      </>
    );
  } else if (askState === "declined") {
    footer = (
      <>
        <DoneBox text={copy.check.declined(hostFirstName)} />
        <VerdictButton
          tone="check"
          label={copy.pass.logDenial}
          isLoading={denial.isLogging}
          onPress={() => void handleDeny()}
        />
      </>
    );
  } else if (askState === "noAnswer") {
    footer = (
      <>
        <DoneBox text={copy.check.noAnswer(hostFirstName)} />
        {callHostButton}
        {denyButton}
      </>
    );
  } else {
    footer = (
      <>
        {canAskHost ? (
          <VerdictButton
            tone="check"
            label={
              askState === "asking"
                ? copy.check.asking(hostFirstName)
                : copy.check.askHostNow
            }
            isDisabled={askState === "asking"}
            onPress={() => void handleAskHost()}
          />
        ) : canLetInHere ? (
          <VerdictButton
            tone="check"
            label={copy.check.letInHere}
            onPress={handleLetInHere}
          />
        ) : (
          callHostButton
        )}
        {denyButton}
      </>
    );
  }

  return (
    <VerdictScreen
      tone="check"
      closeIcon="close"
      closeLabel={copy.pass.backToScanner}
      onClose={goToScanner}
      footer={footer}
    >
      <VerdictHero
        layout="centred"
        iconDiameter={HERO_ICON_DIAMETER}
        icon={
          <Icon name="clock" size={56} color={guardDarkColors.text.primary} />
        }
        word={copy.check.word}
        wordSize={CHECK_WORD_SIZE}
        reason={reasonText(result, openedAt)}
      />
      {pass === null ? (
        <VisitorCard
          name={
            result.codeEntered === null
              ? copy.check.unconfirmedPass
              : copy.check.codeLine(formatGateCode(result.codeEntered))
          }
        />
      ) : (
        <VisitorCard
          avatarText={visitorInitialsOf(pass)}
          avatarTone="amber"
          name={visitorNameOf(pass)}
          line={copy.check.passLine(
            typeLabelOf(pass),
            copy.pass.people(pass.partySize),
            windowOf(pass),
          )}
          tiles={[
            { label: copy.pass.host, value: pass.hostName },
            { label: copy.pass.unit, value: pass.unitLabel },
          ]}
        >
          {pass.note ? (
            <NoteStrip tone="amber" text={copy.check.note(pass.note)} />
          ) : null}
        </VisitorCard>
      )}
    </VerdictScreen>
  );
}
