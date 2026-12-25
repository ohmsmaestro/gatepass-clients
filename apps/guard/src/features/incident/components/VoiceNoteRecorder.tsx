import { formatCountdown } from "@gatepass/core";
import { AppText, Button, useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
} from "expo-audio";
import { useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { copy } from "../../../i18n/en";
import { ListCard } from "../../../ui/ListCard";

/** A voice note the recorder saved to a file. */
export interface RecordedVoiceNote {
  /** `file://…` */
  uri: string;
  durationSeconds: number;
}

interface VoiceNoteRecorderProps {
  voiceNote: RecordedVoiceNote | null;
  onChangeVoiceNote: (voiceNote: RecordedVoiceNote | null) => void;
}

const MAXIMUM_SECONDS = 60;
const MILLISECONDS_PER_SECOND = 1_000;

/**
 * Hold to record up to 60 seconds, then play it back or delete it
 * (GRD-165; the design draws only the "Voice note" button). The note is a
 * small AAC file; it is queued with the report, so it works with no signal.
 */
export function VoiceNoteRecorder({
  voiceNote,
  onChangeVoiceNote,
}: VoiceNoteRecorderProps) {
  const theme = useTheme();
  const recorder = useAudioRecorder(RecordingPresets.LOW_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 500);
  const player = useAudioPlayer(voiceNote?.uri ?? null);
  const playerStatus = useAudioPlayerStatus(player);
  const isHolding = useRef(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handlePressIn() {
    isHolding.current = true;
    setMessage(null);
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        setMessage(copy.incident.recorder.permissionDenied);
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      // The finger may have lifted while the permission sheet was open.
      if (isHolding.current) {
        recorder.record({ forDuration: MAXIMUM_SECONDS });
      }
    } catch {
      setMessage(copy.incident.recorder.failed);
    }
  }

  async function handlePressOut() {
    isHolding.current = false;
    if (!recorder.isRecording && recorderState.durationMillis === 0) {
      return;
    }
    try {
      const durationSeconds = Math.min(
        MAXIMUM_SECONDS,
        Math.round(recorderState.durationMillis / MILLISECONDS_PER_SECOND),
      );
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      if (recorder.uri !== null && durationSeconds > 0) {
        onChangeVoiceNote({ uri: recorder.uri, durationSeconds });
      }
    } catch {
      setMessage(copy.incident.recorder.failed);
    }
  }

  function handlePlayPress() {
    if (playerStatus.playing) {
      player.pause();
      return;
    }
    void player.seekTo(0).then(() => player.play());
  }

  return (
    <ListCard style={styles.card}>
      {voiceNote === null ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={copy.incident.recorder.hold}
            accessibilityHint={copy.incident.recorder.limit}
            onPressIn={() => void handlePressIn()}
            onPressOut={() => void handlePressOut()}
            style={[
              styles.holdButton,
              {
                minHeight: guardDarkSizes.verdictButton,
                borderRadius: theme.radii.button,
                backgroundColor: recorderState.isRecording
                  ? guardDarkColors.danger.solid
                  : guardDarkColors.border.subtle,
              },
            ]}
          >
            <AppText weight="bold">
              {recorderState.isRecording
                ? copy.incident.recorder.recording
                : copy.incident.recorder.hold}
            </AppText>
            <AppText
              variant="label"
              weight="medium"
              tone="secondary"
              accessibilityLiveRegion="polite"
            >
              {recorderState.isRecording
                ? formatCountdown(
                    recorderState.durationMillis / MILLISECONDS_PER_SECOND,
                  )
                : copy.incident.recorder.limit}
            </AppText>
          </Pressable>
        </>
      ) : (
        <View style={styles.saved}>
          <AppText weight="bold" style={styles.flexible}>
            {copy.incident.recorder.added(
              formatCountdown(voiceNote.durationSeconds),
            )}
          </AppText>
          <Button
            variant="secondary"
            dimension="small"
            isBlock={false}
            label={
              playerStatus.playing
                ? copy.incident.recorder.stop
                : copy.incident.recorder.play
            }
            onPress={handlePlayPress}
          />
          <Button
            variant="destructiveOutline"
            dimension="small"
            isBlock={false}
            label={copy.incident.recorder.remove}
            onPress={() => {
              player.pause();
              onChangeVoiceNote(null);
            }}
          />
        </View>
      )}
      {message ? (
        <AppText variant="bodySmall" tone="check">
          {message}
        </AppText>
      ) : null}
    </ListCard>
  );
}

const styles = StyleSheet.create({
  card: { padding: 12, gap: 10 },
  holdButton: { alignItems: "center", justifyContent: "center", gap: 2 },
  saved: { flexDirection: "row", alignItems: "center", gap: 8 },
  flexible: { flex: 1 },
});
