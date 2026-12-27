import type { ColorSchemeName } from "@gatepass/tokens";
import { type ReactNode, type RefObject, useEffect, useRef } from "react";
import {
  Keyboard,
  ScrollView,
  type ScrollViewInstance,
  StatusBar,
  type StyleProp,
  StyleSheet,
  TextInput,
  View,
  type ViewStyle,
} from "react-native";
import {
  type Edge,
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { ThemeProvider, useTheme } from "../theme/ThemeProvider";
import { KeyboardAvoider } from "./KeyboardAvoider";

interface ScreenProps {
  children: ReactNode;
  /** Draw this screen in another colour scheme (`brand`, `success`, `power`). */
  scheme?: ColorSchemeName;
  /** `standard` = 20 pt side margins; `flow` = 24 pt (auth, flow, result screens). */
  margin?: "standard" | "flow" | "none";
  isScrollable?: boolean;
  /** Fixed content under the scroll area, e.g. a sticky action bar. */
  footer?: ReactNode;
  edges?: readonly Edge[];
  contentStyle?: StyleProp<ViewStyle>;
}

const DEFAULT_EDGES: readonly Edge[] = ["top", "bottom", "left", "right"];

/**
 * Whether a `#RRGGBB` colour is dark enough to need light status bar icons
 * (relative luminance below one half).
 */
function isDarkColor(hexadecimalColor: string): boolean {
  const colorDigits = /^#([0-9a-f]{6})$/i.exec(hexadecimalColor)?.[1];
  if (colorDigits === undefined) {
    return false;
  }
  const red = Number.parseInt(colorDigits.slice(0, 2), 16);
  const green = Number.parseInt(colorDigits.slice(2, 4), 16);
  const blue = Number.parseInt(colorDigits.slice(4, 6), 16);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue < 128;
}

/** Clear space kept below the focused field. */
const FOCUSED_FIELD_CLEARANCE = 24;

/** The padding of the avoiding view has to be laid out before the scroll. */
const SCROLL_AFTER_KEYBOARD_MILLISECONDS = 60;

/**
 * Scrolls the focused field of a scrolling screen above the keyboard once
 * the keyboard is up. Without it a field near the bottom of a long form
 * (the word typed to delete an account, a bank account number) stayed
 * under the keyboard or the footer, with what the form says below it.
 */
function useFocusedFieldAboveKeyboard(
  scrollViewReference: RefObject<ScrollViewInstance | null>,
  footerHeightReference: RefObject<number>,
  topInset: number,
): void {
  useEffect(() => {
    let pendingScroll: ReturnType<typeof setTimeout> | undefined;
    const subscription = Keyboard.addListener("keyboardDidShow", () => {
      pendingScroll = setTimeout(() => {
        const focusedInput = TextInput.State.currentlyFocusedInput();
        const scrollView = scrollViewReference.current;
        if (focusedInput == null || scrollView === null) {
          return;
        }
        scrollView.scrollResponderScrollNativeHandleToKeyboard(
          focusedInput,
          // React Native places the field against the keyboard as if
          // the scroll view began at the top of the screen and reached
          // down to the keyboard. Ours begins under the status bar and
          // ends above the footer, so both are added.
          topInset + footerHeightReference.current + FOCUSED_FIELD_CLEARANCE,
          true,
        );
      }, SCROLL_AFTER_KEYBOARD_MILLISECONDS);
    });
    return () => {
      subscription.remove();
      clearTimeout(pendingScroll);
    };
  }, [scrollViewReference, footerHeightReference, topInset]);
}

/** Screen container: safe areas, scheme background and the design's side margins. */
export function Screen({ scheme, ...screenProps }: ScreenProps) {
  if (scheme) {
    return (
      <ThemeProvider scheme={scheme}>
        <ScreenFrame {...screenProps} />
      </ThemeProvider>
    );
  }
  return <ScreenFrame {...screenProps} />;
}

function ScreenFrame({
  children,
  margin = "standard",
  isScrollable = true,
  footer,
  edges = DEFAULT_EDGES,
  contentStyle,
}: Omit<ScreenProps, "scheme">) {
  const theme = useTheme();
  const horizontalMargin =
    margin === "none"
      ? 0
      : margin === "flow"
        ? theme.spacing.flowMargin
        : theme.spacing.screenMargin;
  const paddingStyle: ViewStyle = { paddingHorizontal: horizontalMargin };
  const scrollViewReference = useRef<ScrollViewInstance>(null);
  const footerHeightReference = useRef(0);
  const safeAreaInsets = useSafeAreaInsets();
  useFocusedFieldAboveKeyboard(
    scrollViewReference,
    footerHeightReference,
    safeAreaInsets.top,
  );

  return (
    <SafeAreaView
      edges={edges}
      style={[styles.frame, { backgroundColor: theme.colors.background }]}
    >
      {/* The clock and icons stay readable on the dark schemes (brand,
          success, power, guard). The screen on top decides. */}
      <StatusBar
        barStyle={
          isDarkColor(theme.colors.background)
            ? "light-content"
            : "dark-content"
        }
      />
      {/* Android draws edge to edge, so the window is not resized for the
          keyboard: the padding keeps the focused field and the footer
          above it on both platforms. */}
      <KeyboardAvoider>
        {isScrollable ? (
          <ScrollView
            ref={scrollViewReference}
            style={styles.fill}
            contentContainerStyle={[
              styles.scrollContent,
              paddingStyle,
              contentStyle,
            ]}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.fill, paddingStyle, contentStyle]}>
            {children}
          </View>
        )}
        {footer ? (
          <View
            onLayout={(event) => {
              footerHeightReference.current = event.nativeEvent.layout.height;
            }}
            style={[
              styles.footer,
              paddingStyle,
              { borderTopColor: theme.colors.hairline },
            ]}
          >
            {footer}
          </View>
        ) : null}
      </KeyboardAvoider>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingVertical: 16 },
  footer: {
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
