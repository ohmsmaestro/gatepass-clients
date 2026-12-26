/**
 * The emergency alert tone (EST-017, estate SYSTEM_DESIGN 5.5). No audio
 * file ships with the console: the tone is made with the Web Audio API, a
 * short two-note call (high, then low) that repeats until it is stopped.
 *
 * - A browser lets a page make sound only after the user has clicked or
 *   typed in it. Until then the tone waits and starts on the first click
 *   or key press.
 * - It stops when the alert is acknowledged (the caller calls
 *   `stopAlertTone`), when it is muted, and by itself after two minutes.
 * - "Mute" is kept in memory for this tab only: the console keeps nothing
 *   but the estate id in web storage.
 */

/** The two notes, in hertz: A5 then E5. */
const HIGH_NOTE_FREQUENCY = 880;
const LOW_NOTE_FREQUENCY = 659.25;
const NOTE_SECONDS = 0.18;
const NOTE_GAP_SECONDS = 0.04;
/** Loudness of a note at its peak, of 1. */
const NOTE_PEAK_GAIN = 0.2;
/** The fade in and out that keeps a note from clicking. */
const NOTE_FADE_SECONDS = 0.02;
/** One two-note call every this many milliseconds. */
const REPEAT_MILLISECONDS = 2_500;
/** An unanswered tone stops by itself. */
const LONGEST_TONE_MILLISECONDS = 120_000;

const GESTURE_EVENT_NAMES = ["pointerdown", "keydown"] as const;

type MuteListener = () => void;

let audioContext: AudioContext | null = null;
let repeatTimer: number | undefined;
let stopTimer: number | undefined;
let isToneWanted = false;
let isMuted = false;
let isWaitingForGesture = false;
const muteListeners = new Set<MuteListener>();

function readAudioContext(): AudioContext | null {
  if (typeof window === "undefined" || !("AudioContext" in window)) {
    return null;
  }
  audioContext ??= new AudioContext();
  return audioContext;
}

function playNote(
  toneContext: AudioContext,
  frequency: number,
  startsAt: number,
) {
  const oscillator = toneContext.createOscillator();
  const noteGain = toneContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = frequency;
  noteGain.gain.setValueAtTime(0, startsAt);
  noteGain.gain.linearRampToValueAtTime(
    NOTE_PEAK_GAIN,
    startsAt + NOTE_FADE_SECONDS,
  );
  noteGain.gain.setValueAtTime(
    NOTE_PEAK_GAIN,
    startsAt + NOTE_SECONDS - NOTE_FADE_SECONDS,
  );
  noteGain.gain.linearRampToValueAtTime(0, startsAt + NOTE_SECONDS);
  oscillator.connect(noteGain);
  noteGain.connect(toneContext.destination);
  oscillator.start(startsAt);
  oscillator.stop(startsAt + NOTE_SECONDS);
}

function playTwoNotes() {
  const toneContext = readAudioContext();
  if (!toneContext || toneContext.state !== "running") {
    return;
  }
  const startsAt = toneContext.currentTime;
  playNote(toneContext, HIGH_NOTE_FREQUENCY, startsAt);
  playNote(
    toneContext,
    LOW_NOTE_FREQUENCY,
    startsAt + NOTE_SECONDS + NOTE_GAP_SECONDS,
  );
}

function stopWaitingForGesture() {
  if (!isWaitingForGesture) {
    return;
  }
  isWaitingForGesture = false;
  for (const gestureEventName of GESTURE_EVENT_NAMES) {
    window.removeEventListener(gestureEventName, handleFirstGesture);
  }
}

function clearToneTimers() {
  window.clearInterval(repeatTimer);
  window.clearTimeout(stopTimer);
  repeatTimer = undefined;
  stopTimer = undefined;
}

function beginRepeating() {
  clearToneTimers();
  playTwoNotes();
  repeatTimer = window.setInterval(playTwoNotes, REPEAT_MILLISECONDS);
  stopTimer = window.setTimeout(stopAlertTone, LONGEST_TONE_MILLISECONDS);
}

function handleFirstGesture() {
  stopWaitingForGesture();
  if (isToneWanted && !isMuted) {
    void ringNow();
  }
}

async function ringNow() {
  const toneContext = readAudioContext();
  if (!toneContext) {
    return;
  }
  if (toneContext.state !== "running") {
    try {
      await toneContext.resume();
    } catch {
      // The browser refused: wait for a click or a key press.
    }
  }
  if (!isToneWanted || isMuted) {
    return;
  }
  if (toneContext.state === "running") {
    beginRepeating();
    return;
  }
  if (!isWaitingForGesture) {
    isWaitingForGesture = true;
    for (const gestureEventName of GESTURE_EVENT_NAMES) {
      window.addEventListener(gestureEventName, handleFirstGesture);
    }
  }
}

/** Starts the repeating tone for a new emergency alert, unless muted. */
export function startAlertTone(): void {
  isToneWanted = true;
  if (!isMuted) {
    void ringNow();
  }
}

/** Stops the tone: the alert was acknowledged or closed. */
export function stopAlertTone(): void {
  isToneWanted = false;
  clearToneTimers();
  stopWaitingForGesture();
}

export function isAlertToneMuted(): boolean {
  return isMuted;
}

/** Mutes or unmutes the tone in this tab; a wanted tone follows at once. */
export function setAlertToneMuted(shouldMute: boolean): void {
  if (isMuted === shouldMute) {
    return;
  }
  isMuted = shouldMute;
  if (isMuted) {
    clearToneTimers();
    stopWaitingForGesture();
  } else if (isToneWanted) {
    void ringNow();
  }
  for (const notifyMuteListener of muteListeners) {
    notifyMuteListener();
  }
}

/** For `useSyncExternalStore`: hears every change of the mute setting. */
export function subscribeToAlertToneMute(listener: MuteListener): () => void {
  muteListeners.add(listener);
  return () => {
    muteListeners.delete(listener);
  };
}
