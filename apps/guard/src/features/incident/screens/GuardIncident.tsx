// 90 · Report incident (GuardIncident.dc.html)
import {
  AppText,
  Banner,
  Button,
  Icon,
  Screen,
  TextArea,
  TextField,
  useTheme,
} from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type {
  GuardRouteProp,
  GuardStackNavigation,
} from "../../../app/navigation/routes";
import { openCaptureSheet } from "../../../app/navigation/sheets";
import { copy } from "../../../i18n/en";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import {
  INCIDENT_DESCRIPTION_MAXIMUM_LENGTH,
  INCIDENT_TYPES,
  type IncidentType,
  reportIncident,
} from "../../../services/incident/incidentService";
import {
  discardCapture,
  registerCapture,
} from "../../../services/media/mediaService";
import { RadioTileGrid } from "../../../ui/RadioTileGrid";
import { ScreenHeader } from "../../../ui/ScreenHeader";
import {
  type RecordedVoiceNote,
  VoiceNoteRecorder,
} from "../components/VoiceNoteRecorder";

const INVOLVED_MAXIMUM_LENGTH = 120;

/**
 * A quick report to the estate office. No type is chosen for the guard
 * (the mock's "Refused ID" is sample data); "Send" needs a type. Who is
 * involved comes prefilled from the screen the guard came from and can be
 * edited. The report, its photo and its voice note are saved and queued in
 * one step, so the form works the same with no signal; 91 says which.
 */
export function GuardIncident() {
  const theme = useTheme();
  const navigation = useNavigation<GuardStackNavigation>();
  const route = useRoute<GuardRouteProp<"GuardIncident">>();
  const [type, setType] = useState<IncidentType | null>(null);
  const [involved, setInvolved] = useState(route.params?.involved ?? "");
  const [description, setDescription] = useState("");
  const [photoMediaId, setPhotoMediaId] = useState<string | null>(null);
  const [voiceNote, setVoiceNote] = useState<RecordedVoiceNote | null>(null);
  const [isRecorderOpen, setIsRecorderOpen] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  function leave() {
    // A photo that was taken for a report that is not sent is not kept.
    void discardCapture(photoMediaId);
    navigation.goBack();
  }
  useHardwareBack(leave);

  async function handlePhotoPress() {
    const photo = await openCaptureSheet(navigation, "INCIDENT_PHOTO");
    if (photo !== null) {
      void discardCapture(photoMediaId);
      setPhotoMediaId(photo.mediaId);
    }
  }

  async function handleSendPress() {
    if (type === null || isSending) {
      return;
    }
    setIsSending(true);
    setHasFailed(false);
    const voiceMedia =
      voiceNote === null
        ? null
        : await registerCapture({
            kind: "VOICE_NOTE",
            localPath: voiceNote.uri,
            contentType: "audio/mp4",
          }).catch(() => null);
    const summary = await reportIncident({
      type,
      involved,
      description,
      photoMediaId,
      voiceMediaId: voiceMedia?.id ?? null,
      visitId: route.params?.visitId ?? null,
    });
    setIsSending(false);
    if (summary === null) {
      setHasFailed(true);
      return;
    }
    navigation.replace("IncidentSent", { summary });
  }

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <Button
          variant="destructive"
          label={copy.incident.send}
          isLoading={isSending}
          disabled={type === null}
          onPress={() => void handleSendPress()}
        />
      }
    >
      <ScreenHeader
        backLabel={copy.common.back}
        onBackPress={leave}
        title={copy.incident.title}
      />

      <View style={styles.group}>
        <AppText variant="label" weight="semiBold" tone="label">
          {copy.incident.whatHappened}
        </AppText>
        <RadioTileGrid
          accessibilityLabel={copy.incident.whatHappened}
          columns={3}
          tone="red"
          options={INCIDENT_TYPES.map((incidentType) => ({
            value: incidentType,
            label: copy.incident.types[incidentType],
          }))}
          value={type}
          onChangeValue={setType}
        />
      </View>

      <TextField
        label={copy.incident.whoInvolved}
        value={involved}
        onChangeText={setInvolved}
        placeholder={copy.incident.describeInvolved}
        maxLength={INVOLVED_MAXIMUM_LENGTH}
      />

      <View style={styles.pair}>
        <View style={styles.flexible}>
          <Button
            variant="secondary"
            label={copy.incident.photo}
            leadingIcon={
              <Icon
                name={photoMediaId === null ? "image" : "check"}
                size={theme.sizes.iconSmall}
                color={
                  photoMediaId === null
                    ? guardDarkColors.text.primary
                    : guardDarkColors.brand.green
                }
              />
            }
            onPress={() => void handlePhotoPress()}
          />
        </View>
        <View style={styles.flexible}>
          <Button
            variant="secondary"
            label={copy.incident.voiceNote}
            leadingIcon={
              voiceNote === null ? undefined : (
                <Icon
                  name="check"
                  size={theme.sizes.iconSmall}
                  color={guardDarkColors.brand.green}
                />
              )
            }
            onPress={() => setIsRecorderOpen((isOpen) => !isOpen)}
          />
        </View>
      </View>
      {isRecorderOpen || voiceNote !== null ? (
        <VoiceNoteRecorder
          voiceNote={voiceNote}
          onChangeVoiceNote={setVoiceNote}
        />
      ) : null}

      <TextArea
        label={copy.incident.description}
        value={description}
        onChangeText={setDescription}
        maximumLength={INCIDENT_DESCRIPTION_MAXIMUM_LENGTH}
      />

      {hasFailed ? (
        <Banner
          tone="deny"
          announce="alert"
          message={copy.incident.saveFailed}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingBottom: 24 },
  group: { gap: 10 },
  pair: { flexDirection: "row", gap: 12 },
  flexible: { flex: 1 },
});
