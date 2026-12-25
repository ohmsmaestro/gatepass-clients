import { accentColors } from "@gatepass/tokens";
import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeProvider";

interface BottomSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  /** When false, tapping the scrim does not close the sheet. */
  isDismissible?: boolean;
}

/**
 * Bottom sheet shell: 50% scrim, white panel with a 28 pt top radius and a
 * grab handle. Use `BottomSheetPanel` directly inside a transparent-modal
 * route; use `BottomSheet` for a sheet owned by one screen's state.
 *
 * M0 shell on the core `Modal`. Drag-to-dismiss and snap points arrive with
 * the `@gorhom/bottom-sheet` implementation behind the same props.
 */
export function BottomSheet({
  isOpen,
  onClose,
  title,
  children,
  isDismissible = true,
}: BottomSheetProps) {
  return (
    <Modal
      visible={isOpen}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <BottomSheetPanel
        title={title}
        onClose={onClose}
        isDismissible={isDismissible}
      >
        {children}
      </BottomSheetPanel>
    </Modal>
  );
}

type BottomSheetPanelProps = Omit<BottomSheetProps, "isOpen">;

export function BottomSheetPanel({
  onClose,
  title,
  children,
  isDismissible = true,
}: BottomSheetPanelProps) {
  const theme = useTheme();
  const safeAreaInsets = useSafeAreaInsets();

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.container}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        disabled={!isDismissible}
        onPress={onClose}
        style={[styles.scrim, { backgroundColor: accentColors.scrim }]}
      />
      <View
        accessibilityViewIsModal
        style={[
          styles.panel,
          {
            backgroundColor: theme.colors.surface,
            borderTopLeftRadius: theme.radii.sheet,
            borderTopRightRadius: theme.radii.sheet,
            paddingHorizontal: theme.spacing.flowMargin,
            paddingBottom: Math.max(safeAreaInsets.bottom, 16),
          },
        ]}
      >
        <View
          style={[styles.handle, { backgroundColor: theme.colors.border }]}
        />
        {title ? (
          <Text
            accessibilityRole="header"
            style={{
              color: theme.colors.textPrimary,
              fontFamily: theme.fonts.interface.bold,
              fontSize: theme.fontSizes.section,
              marginBottom: 12,
            }}
          >
            {title}
          </Text>
        ) : null}
        {children}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "flex-end" },
  scrim: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  panel: { paddingTop: 10, maxHeight: "88%" },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    marginBottom: 14,
  },
});
