/** 176 · Guards & gates — enrol gate phone (WebEnrolPhone.dc.html) */
import { Dialog } from "@headlessui/react";
import { CheckIcon } from "@heroicons/react/20/solid";
import { ArrowPathIcon } from "@heroicons/react/24/outline";
import { formatCountdown } from "@gatepass/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { createEnrolmentCodeApi, getEnrolmentCodeApi } from "@/api/guards";
import type { ApiError } from "@/api/client/request";
import type { EnrolmentCode } from "@/api/interfaces/guards";
import type { LiveFeedEventType } from "@/api/live-feed";
import { useCountdown } from "@/components/hooks/use-countdown";
import { useTopic } from "@/components/hooks/use-topic";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { CodePanel } from "@/components/ui/code-panel";
import { Spinner } from "@/components/ui/loader";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import EstateContext from "@/context/estate-context";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { formatDayAndMonth } from "@/utils/functions/format";
import { serverNow } from "@/utils/functions/dates";
import { track } from "@/utils/functions/track";

interface EnrolPhoneModalProps {
  isOpen: boolean;
  /** The gate to start with, from a gate card; `null` to choose here. */
  initialGateId: string | null;
  onClose: () => void;
}

/** Where the enrolment of the chosen gate stands. */
type EnrolmentPhase =
  /** No gate chosen yet. */
  | { kind: "choosing" }
  | { kind: "issuing" }
  | { kind: "waiting"; enrolmentCode: EnrolmentCode }
  | { kind: "expired" }
  | { kind: "enrolled"; deviceModel: string }
  | { kind: "failed"; message: string };

const ENROLMENT_EVENTS: readonly LiveFeedEventType[] = ["enrolment.completed"];
const POLL_INTERVAL_MILLISECONDS = 5000;
const SETUP_STEPS = [
  "Install Gatepass Guard",
  "Tap “Set up this gate phone”",
  "Type the code",
];

function issueErrorMessage(error: ApiError): string {
  if (isAccessDeniedError(error)) {
    return NO_PERMISSION_MESSAGE;
  }
  if (error.status === 404 || error.status === 405 || error.status === 501) {
    return "Gate phones can’t be enrolled from here yet.";
  }
  return "We couldn’t make a code. Try again.";
}

/**
 * `/guards?modal=enrol-phone`: each gate has one phone. Choosing the gate
 * issues a one-time code (single use, 15 minutes, with a live countdown)
 * to type into Gatepass Guard on the new phone. The modal then waits,
 * asking every five seconds and on the realtime `enrolment.completed`
 * event, until the phone is enrolled or the code runs out. "New code"
 * issues another and the one before stops working; so does choosing a
 * different gate. The old phone keeps working until the new one redeems
 * the code. Closing the modal stops the waiting; the code is held in
 * memory only.
 */
const EnrolPhoneModal = ({
  isOpen,
  initialGateId,
  onClose,
}: EnrolPhoneModalProps) => {
  const { gates } = EstateContext.useContainer();
  const [gateId, setGateId] = useState("");
  const [phase, setPhase] = useState<EnrolmentPhase>({ kind: "choosing" });
  /** Tells an answer that arrives late which request it belonged to. */
  const issueNumber = useRef(0);

  const ensureGates = gates.ensure;
  const refreshGates = gates.refresh;
  const activeGates = (gates.value ?? []).filter(
    (gate) => gate.status === "ACTIVE",
  );
  const chosenGate = activeGates.find((gate) => gate.id === gateId);
  /** Whether the chosen gate has a phone now, for the events below. */
  const hasEnrolledPhone = useRef(false);
  hasEnrolledPhone.current = Boolean(chosenGate?.device);
  /** The enrolment being timed: from the gate's first code to its phone. */
  const trackedEnrolment = useRef<{
    startedAt: number;
    isReplacement: boolean;
  } | null>(null);

  const issueCode = useCallback(async (chosenGateId: string) => {
    issueNumber.current += 1;
    const thisIssue = issueNumber.current;
    if (!chosenGateId) {
      setPhase({ kind: "choosing" });
      return;
    }
    setPhase({ kind: "issuing" });
    const [enrolmentCode, error] = await createEnrolmentCodeApi(chosenGateId);
    if (thisIssue !== issueNumber.current) {
      return;
    }
    if (!error && trackedEnrolment.current === null) {
      trackedEnrolment.current = {
        startedAt: Date.now(),
        isReplacement: hasEnrolledPhone.current,
      };
      track("phone_enrol_started", {
        replaced: trackedEnrolment.current.isReplacement,
      });
    }
    setPhase(
      error
        ? { kind: "failed", message: issueErrorMessage(error) }
        : { kind: "waiting", enrolmentCode },
    );
  }, []);

  useEffect(() => {
    if (isOpen) {
      ensureGates();
    }
  }, [isOpen, ensureGates]);

  // Opening starts from the gate of the card that opened it, if any.
  useEffect(() => {
    if (!isOpen) {
      // Any answer still on its way belongs to a closed modal.
      issueNumber.current += 1;
      trackedEnrolment.current = null;
      setPhase({ kind: "choosing" });
      setGateId("");
      return;
    }
    if (initialGateId) {
      setGateId(initialGateId);
      void issueCode(initialGateId);
    }
  }, [isOpen, initialGateId, issueCode]);

  const waitingCode = phase.kind === "waiting" ? phase.enrolmentCode : null;
  const waitingCodeId = waitingCode?.codeId ?? null;
  const secondsLeft = useCountdown(
    waitingCode ? new Date(waitingCode.expiresAt).getTime() : null,
  );

  const checkStatus = useCallback(async () => {
    if (!waitingCodeId || !gateId) {
      return;
    }
    const thisIssue = issueNumber.current;
    const [codeStatus, error] = await getEnrolmentCodeApi({
      gateId,
      codeId: waitingCodeId,
    });
    // A failed check is asked again on the next turn.
    if (error || thisIssue !== issueNumber.current) {
      return;
    }
    if (codeStatus.status === "ENROLLED") {
      if (trackedEnrolment.current !== null) {
        track("phone_enrol_completed", {
          seconds: Math.round(
            (Date.now() - trackedEnrolment.current.startedAt) / 1000,
          ),
          replaced: trackedEnrolment.current.isReplacement,
        });
        trackedEnrolment.current = null;
      }
      setPhase({
        kind: "enrolled",
        deviceModel: codeStatus.device?.model ?? "The phone",
      });
      void refreshGates();
    } else if (
      codeStatus.status === "EXPIRED" ||
      codeStatus.status === "VOIDED"
    ) {
      setPhase({ kind: "expired" });
    }
  }, [waitingCodeId, gateId, refreshGates]);

  useEffect(() => {
    if (!waitingCodeId) {
      return undefined;
    }
    const pollTimer = window.setInterval(
      () => void checkStatus(),
      POLL_INTERVAL_MILLISECONDS,
    );
    return () => window.clearInterval(pollTimer);
  }, [waitingCodeId, checkStatus]);

  useTopic(ENROLMENT_EVENTS, () => void checkStatus());

  // The code ran out while the modal was waiting.
  useEffect(() => {
    if (waitingCode && secondsLeft === 0) {
      const hasRunOut =
        new Date(waitingCode.expiresAt).getTime() <= serverNow();
      if (hasRunOut) {
        setPhase({ kind: "expired" });
      }
    }
  }, [waitingCode, secondsLeft]);

  function chooseGate(chosenGateId: string) {
    trackedEnrolment.current = null;
    setGateId(chosenGateId);
    void issueCode(chosenGateId);
  }

  if (phase.kind === "enrolled") {
    return (
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        dimensions="xl"
        showCloseIcon={false}
      >
        <div className="flex flex-col items-center text-center">
          <span className="inline-flex h-12 w-12 items-center justify-center rounded-pill bg-success-bg text-success-fg">
            <CheckIcon className="h-6 w-6" aria-hidden="true" />
          </span>
          <Dialog.Title className="mt-4 text-[16px] font-semibold leading-6 text-content">
            {phase.deviceModel} is enrolled for {chosenGate?.name ?? "the gate"}
          </Dialog.Title>
          <Dialog.Description className="mt-1 text-base text-content-secondary">
            Guards can sign in to it with their own PIN now.
          </Dialog.Description>
        </div>
        <Button
          variant="primary"
          dimension="md"
          isBlock
          className="mt-5"
          onClick={onClose}
        >
          Done
        </Button>
      </Modal>
    );
  }

  const replacedPhone = waitingCode?.replaces ?? chosenGate?.device ?? null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Enrol a gate phone"
      description="Each gate has one phone. Guards sign in to it with their own PIN."
      dimensions="xl"
      footer={
        <>
          <Button variant="outline" dimension="md" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="outline"
            dimension="md"
            disabled={!gateId}
            isLoading={phase.kind === "issuing"}
            onClick={() => void issueCode(gateId)}
            leftSlot={() => (
              <ArrowPathIcon className="h-4 w-4" aria-hidden="true" />
            )}
          >
            New code
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Select
          id="enrol-phone-gate"
          label="Gate"
          isRequired
          disabled={gates.value === null}
          value={gateId}
          onChange={(changeEvent) => chooseGate(changeEvent.target.value)}
          helperText={
            gateId && replacedPhone
              ? `This replaces the ${replacedPhone.model} enrolled on ${formatDayAndMonth(`${replacedPhone.enrolledOn}T12:00:00+01:00`)}`
              : undefined
          }
        >
          <option value="">
            {gates.value === null ? "Loading gates…" : "Choose a gate"}
          </option>
          {activeGates.map((gate) => (
            <option key={gate.id} value={gate.id}>
              {gate.descriptor
                ? `${gate.name} · ${gate.descriptor}`
                : gate.name}
            </option>
          ))}
        </Select>

        {phase.kind === "failed" ? (
          <Callout variant="danger">{phase.message}</Callout>
        ) : null}

        <div className="grid grid-cols-[1.2fr_1fr] gap-5 rounded-xl bg-paper px-5 py-4">
          <CodePanel
            alignment="left"
            className="!bg-transparent !p-0"
            caption="On the new phone, open Gatepass Guard and type"
            code={waitingCode?.code}
            placeholder={
              phase.kind === "issuing"
                ? "Making a code…"
                : phase.kind === "expired"
                  ? "This code has expired"
                  : "Choose a gate to get a code"
            }
            note={
              waitingCode
                ? `Works once · expires in ${formatCountdown(secondsLeft)}`
                : phase.kind === "expired"
                  ? "Press “New code” for another."
                  : "Works once · expires in 15 minutes"
            }
          />
          <ol className="flex flex-col justify-center gap-2 border-l border-line pl-5 text-base text-content">
            {SETUP_STEPS.map((setupStep, stepPosition) => (
              <li key={setupStep} className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-pill bg-white font-figure text-tiny font-semibold text-content-secondary ring-1 ring-line"
                >
                  {stepPosition + 1}
                </span>
                {setupStep}
              </li>
            ))}
          </ol>
        </div>

        <p
          role="status"
          className="flex items-center gap-2 text-base text-content-secondary"
        >
          {phase.kind === "waiting" ? (
            <>
              <Spinner className="h-3.5 w-3.5 text-warning-strong" />
              Waiting for the phone…
            </>
          ) : phase.kind === "expired" ? (
            <>
              <span
                className="h-2 w-2 rounded-pill bg-content-muted"
                aria-hidden="true"
              />
              This code has expired
            </>
          ) : null}
        </p>
      </div>
    </Modal>
  );
};

export default EnrolPhoneModal;
