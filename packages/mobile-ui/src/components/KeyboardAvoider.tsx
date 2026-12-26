import { type ReactNode, useEffect, useState } from "react";
import {
  Keyboard,
  KeyboardAvoidingView,
  type LayoutChangeEvent,
  Platform,
  StyleSheet,
  View,
} from "react-native";

interface KeyboardAvoiderProps {
  children: ReactNode;
}

/**
 * Keeps its content above the keyboard, including a keyboard that was
 * already open when the screen appeared.
 *
 * React Native's `KeyboardAvoidingView` only learns where the keyboard is
 * from the show event. A screen that opens with the keyboard still up (the
 * previous screen had a focused field and this one focuses its own) never
 * gets that event, so its footer sat under the keyboard. Until the first
 * keyboard event arrives, this view pads by the keyboard's current position
 * itself; after that the avoiding view takes over.
 */
export function KeyboardAvoider({ children }: KeyboardAvoiderProps) {
  const [keyboardTopAtOpen, setKeyboardTopAtOpen] = useState<number | null>(
    () => (Keyboard.isVisible() ? (Keyboard.metrics()?.screenY ?? null) : null),
  );
  const [frameBottom, setFrameBottom] = useState<number | null>(null);

  useEffect(() => {
    const forgetKeyboardAtOpen = () => setKeyboardTopAtOpen(null);
    const eventNames =
      Platform.OS === "ios"
        ? (["keyboardWillChangeFrame", "keyboardWillHide"] as const)
        : (["keyboardDidShow", "keyboardDidHide"] as const);
    const subscriptions = eventNames.map((eventName) =>
      Keyboard.addListener(eventName, forgetKeyboardAtOpen),
    );
    return () => subscriptions.forEach((subscription) => subscription.remove());
  }, []);

  const handleLayout = (event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    setFrameBottom(y + height);
  };

  const paddingAtOpen =
    keyboardTopAtOpen === null || frameBottom === null
      ? 0
      : Math.max(frameBottom - keyboardTopAtOpen, 0);

  // The avoiding view stays the outer view: it measures itself against the
  // safe area frame around it, so nothing may sit between the two.
  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={styles.fill}
      onLayout={handleLayout}
    >
      <View style={[styles.fill, { paddingBottom: paddingAtOpen }]}>
        {children}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
