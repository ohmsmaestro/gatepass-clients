import { Button, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet, TextInput, View } from "react-native";

interface SupportComposerProps {
  value: string;
  onChangeText: (enteredText: string) => void;
  onSendPress: () => void;
  /** Read by screen readers; the field shows only its placeholder. */
  accessibilityLabel: string;
  placeholder: string;
  sendLabel: string;
  maximumLength: number;
  isSendDisabled: boolean;
  isSending: boolean;
}

const MAXIMUM_HEIGHT = 120;

/** The message field of the support chat with its "Send" button. */
export function SupportComposer({
  value,
  onChangeText,
  onSendPress,
  accessibilityLabel,
  placeholder,
  sendLabel,
  maximumLength,
  isSendDisabled,
  isSending,
}: SupportComposerProps) {
  const theme = useTheme();
  return (
    <View style={styles.composer}>
      <TextInput
        accessibilityLabel={accessibilityLabel}
        multiline
        maxLength={maximumLength}
        value={value}
        onChangeText={onChangeText}
        editable={!isSending}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.textPlaceholder}
        style={[
          styles.input,
          {
            minHeight: theme.sizes.touchTarget,
            borderRadius: theme.radii.field,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface,
            color: theme.colors.textPrimary,
            fontFamily: theme.fonts.interface.regular,
            fontSize: theme.fontSizes.body,
          },
        ]}
      />
      <Button
        label={sendLabel}
        dimension="medium"
        isBlock={false}
        disabled={isSendDisabled}
        isLoading={isSending}
        onPress={onSendPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  composer: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  input: {
    flex: 1,
    maxHeight: MAXIMUM_HEIGHT,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    borderWidth: 1,
  },
});
