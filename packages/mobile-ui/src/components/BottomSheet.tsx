import { accentColors, radii } from "@gatepass/tokens";
import { type ReactNode, useMemo, useRef } from "react";
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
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
  /**
   * When false, neither a tap on the scrim nor a downward drag closes the
   * sheet (an action is running).
   */
  isDismissible?: boolean;
}

/** A drag further than this, or faster than the velocity below, closes the sheet. */
const DISMISS_DRAG_DISTANCE = 96;
const DISMISS_DRAG_VELOCITY = 0.9;
/** Vertical movement before a touch on the handle counts as a drag. */
const DRAG_START_DISTANCE = 4;

/**
 * Bottom sheet shell: 50% scrim, white panel with a 28 pt top radius and a
 * grab handle. Use `BottomSheetPanel` directly inside a transparent-modal
 * route; use `BottomSheet` for a sheet owned by one screen's state.
 *
 * Closes on a scrim tap, on a downward drag of the handle or title and on
 * the Android back button. Built on the core `Modal`, `Animated` and
 * `PanResponder`; no gesture library is needed.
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
  const dragOffset = useRef(new Animated.Value(0)).current;
  // The responder is built once; it reads the latest props through this.
  const latest = useRef({ onClose, isDismissible });
  latest.current = { onClose, isDismissible };

  const dragResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_touchEvent, gesture) =>
          latest.current.isDismissible &&
          gesture.dy > DRAG_START_DISTANCE &&
          Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove(_touchEvent, gesture) {
          dragOffset.setValue(Math.max(0, gesture.dy));
        },
        onPanResponderRelease(_touchEvent, gesture) {
          if (
            gesture.dy > DISMISS_DRAG_DISTANCE ||
            gesture.vy > DISMISS_DRAG_VELOCITY
          ) {
            latest.current.onClose();
          }
          Animated.spring(dragOffset, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 0,
          }).start();
        },
        onPanResponderTerminate() {
          Animated.spring(dragOffset, {
            toValue: 0,
            useNativeDriver: true,
            bounciness: 0,
          }).start();
        },
      }),
    [dragOffset],
  );

  return (
    // Android draws edge to edge, so the window is not resized for the
    // keyboard: the padding lifts the sheet above it on both platforms.
    <KeyboardAvoidingView behavior="padding" style={styles.container}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close"
        disabled={!isDismissible}
        onPress={onClose}
        style={[styles.scrim, { backgroundColor: accentColors.scrim }]}
      />
      <Animated.View
        accessibilityViewIsModal
        onAccessibilityEscape={isDismissible ? onClose : undefined}
        style={[
          styles.panel,
          {
            backgroundColor: theme.colors.surface,
            borderTopLeftRadius: theme.radii.sheet,
            borderTopRightRadius: theme.radii.sheet,
            paddingHorizontal: theme.spacing.flowMargin,
            paddingBottom: Math.max(safeAreaInsets.bottom, 16),
            transform: [{ translateY: dragOffset }],
          },
        ]}
      >
        {/* The handle and the title are the drag zone; the content below
            keeps its own scrolling and taps. */}
        <View {...dragResponder.panHandlers} style={styles.dragZone}>
          <View
            style={[styles.handle, { backgroundColor: theme.colors.border }]}
          />
          {title ? (
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={theme.maximumFontSizeMultiplier}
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
        </View>
        {children}
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: "flex-end" },
  scrim: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
  panel: { maxHeight: "88%" },
  dragZone: { paddingTop: 10 },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    // Fully round ends: the handle is 4 pt high.
    borderRadius: radii.pill,
    marginBottom: 14,
  },
});
