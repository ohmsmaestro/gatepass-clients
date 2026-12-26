import { StyleSheet, Text, View } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useTheme } from "../theme/ThemeProvider";
import { Icon } from "./Icon";

interface PickerFieldProps {
  label: string;
  /** The chosen option; leave out to show the placeholder. */
  value?: string;
  placeholder?: string;
  /** Grey line under the value, e.g. "Search 24 banks and microfinance banks". */
  detail?: string;
  onPress: () => void;
  /** Draws the red asterisk of a required field after the label. */
  isRequired?: boolean;
  isDisabled?: boolean;
  error?: string;
}

/**
 * Field that opens a list: the chosen value, an optional grey sub-line and a
 * chevron. The list itself (a sheet) belongs to the screen.
 */
export function PickerField({
  label,
  value,
  placeholder,
  detail,
  onPress,
  isRequired = false,
  isDisabled = false,
  error,
}: PickerFieldProps) {
  const theme = useTheme();
  const hasError = Boolean(error);
  return (
    <View style={styles.field}>
      <Text
        style={{
          color: theme.colors.textLabel,
          fontFamily: theme.fonts.interface.semiBold,
          fontSize: theme.fontSizes.label,
        }}
      >
        {label}
        {isRequired ? (
          <Text style={{ color: theme.colors.status.deny.solid }}> *</Text>
        ) : null}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          value ? `${label}, ${value}` : `${label}, ${placeholder ?? ""}`
        }
        accessibilityState={{ disabled: isDisabled }}
        disabled={isDisabled}
        onPress={onPress}
        style={[
          styles.trigger,
          {
            minHeight: theme.sizes.field,
            borderRadius: theme.radii.field,
            borderColor: hasError
              ? theme.colors.status.deny.border
              : theme.colors.border,
            borderWidth: hasError ? 1.5 : 1,
            backgroundColor: theme.colors.surface,
            opacity: isDisabled ? 0.5 : 1,
          },
        ]}
      >
        <View style={styles.text}>
          <Text
            numberOfLines={1}
            style={{
              color: value
                ? theme.colors.textPrimary
                : theme.colors.textPlaceholder,
              fontFamily: theme.fonts.interface.medium,
              fontSize: theme.fontSizes.bodyLarge,
            }}
          >
            {value ?? placeholder ?? ""}
          </Text>
          {detail ? (
            <Text
              numberOfLines={1}
              style={{
                color: theme.colors.textSecondary,
                fontFamily: theme.fonts.interface.regular,
                fontSize: theme.fontSizes.meta,
              }}
            >
              {detail}
            </Text>
          ) : null}
        </View>
        <Icon
          name="chevronDown"
          size={theme.sizes.icon - 4}
          color={theme.colors.textPlaceholder}
        />
      </Pressable>
      {hasError ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{
            color: theme.colors.status.deny.text,
            fontFamily: theme.fonts.interface.medium,
            fontSize: theme.fontSizes.label,
          }}
        >
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  text: { flex: 1, gap: 2 },
});
