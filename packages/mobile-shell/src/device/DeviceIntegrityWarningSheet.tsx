import { AppText, BottomSheet, Button } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";

interface DeviceIntegrityWarningSheetProps {
  isOpen: boolean;
  /** The heading of the warning. */
  title: string;
  /** One or more paragraphs: what the app found and what it switched off. */
  paragraphs: readonly string[];
  /** The label of the button that acknowledges the warning. */
  acknowledgeLabel: string;
  onAcknowledge: () => void;
  /** With a label and a handler, a second button that backs out. */
  cancelLabel?: string;
  onCancel?: () => void;
}

/**
 * The warning a rooted or jailbroken phone gets (tenant SYSTEM_DESIGN
 * section 12, landlord section 14). The app that shows it supplies the
 * words and decides when: the tenant app once per phone, the landlord app
 * before a payout account change. A tap outside or a drag down counts as
 * backing out when there is a cancel handler, as acknowledging otherwise.
 */
export function DeviceIntegrityWarningSheet({
  isOpen,
  title,
  paragraphs,
  acknowledgeLabel,
  onAcknowledge,
  cancelLabel,
  onCancel,
}: DeviceIntegrityWarningSheetProps) {
  return (
    <BottomSheet
      isOpen={isOpen}
      title={title}
      onClose={onCancel ?? onAcknowledge}
    >
      <View style={styles.content}>
        {paragraphs.map((paragraph) => (
          <AppText key={paragraph} variant="body" tone="secondary">
            {paragraph}
          </AppText>
        ))}
        <View style={styles.actions}>
          <Button label={acknowledgeLabel} onPress={onAcknowledge} />
          {cancelLabel !== undefined && onCancel !== undefined ? (
            <Button
              label={cancelLabel}
              variant="secondary"
              dimension="medium"
              onPress={onCancel}
            />
          ) : null}
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, paddingBottom: 8 },
  actions: { gap: 8, marginTop: 8 },
});
