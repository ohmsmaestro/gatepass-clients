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

  // True from a keyboard's going until the next one shows (see below).
  const [isKeyboardGone, setKeyboardGone] = useState(false);

  useEffect(() => {
    const forgetKeyboardAtOpen = () => setKeyboardTopAtOpen(null);
    const eventNames =
      Platform.OS === "ios"
        ? (["keyboardWillChangeFrame", "keyboardWillHide"] as const)
        : (["keyboardDidShow", "keyboardDidHide"] as const);
    const subscriptions = eventNames.map((eventName) =>
      Keyboard.addListener(eventName, forgetKeyboardAtOpen),
    );
    // On iPhone a screen can open while the keyboard of the screen before
    // is on its way down (a sheet with a focused field hands over to the
    // next screen). The "will hide" and "will change frame" events have
    // passed by then, yet the keyboard still counts as visible: this view
    // and React Native's avoiding view both padded for it and nothing took
    // the padding away, so the screen stayed cut off where the keyboard
    // had been. "Did hide" still arrives: it ends all padding until a
    // keyboard shows again.
    const hideSubscription = Keyboard.addListener("keyboardDidHide", () => {
      forgetKeyboardAtOpen();
      setKeyboardGone(true);
    });
    const showSubscriptions = (
      ["keyboardWillShow", "keyboardDidShow"] as const
    ).map((eventName) =>
      Keyboard.addListener(eventName, () => setKeyboardGone(false)),
    );
    return () => {
      subscriptions.forEach((subscription) => subscription.remove());
      hideSubscription.remove();
      showSubscriptions.forEach((subscription) => subscription.remove());
    };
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
      enabled={!isKeyboardGone}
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
