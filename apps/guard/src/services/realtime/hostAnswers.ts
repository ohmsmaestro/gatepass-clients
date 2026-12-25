/**
 * `pass.host_answer {passId, answer}` from the device topic (SYSTEM_DESIGN
 * section 7.6). The realtime client calls `publishHostAnswer`; 76 listens
 * while it waits for the host. Until the realtime client exists nothing
 * publishes here, and an allow still arrives as a pass upsert through sync.
 */
export type HostAnswer = "ALLOWED" | "DECLINED";

type HostAnswerListener = (passId: string, answer: HostAnswer) => void;

const listeners = new Set<HostAnswerListener>();

export function publishHostAnswer(passId: string, answer: HostAnswer): void {
  for (const listener of listeners) {
    listener(passId, answer);
  }
}

export function onHostAnswer(listener: HostAnswerListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
