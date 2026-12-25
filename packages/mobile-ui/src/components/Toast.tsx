import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Animated, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";

interface ToastMessage {
  /** Changes with every toast, so the same words can be shown twice. */
  sequence: number;
  text: string;
}

type ShowToast = (text: string) => void;

const ToastContext = createContext<ShowToast | null>(null);

const VISIBLE_MILLISECONDS = 4000;
const FADE_MILLISECONDS = 180;
/** Clears the tab bar and the sticky action bar. */
const BOTTOM_OFFSET = 96;

interface ToastProviderProps {
  children: ReactNode;
}

/**
 * Draws one short confirmation above everything below it ("Invite resent.
 * Expires Wed 30 Dec."). A new toast replaces the one on screen. Announced
 * politely to screen readers; it never takes focus and needs no dismissal.
 */
export function ToastProvider({ children }: ToastProviderProps) {
  const theme = useTheme();
  const safeAreaInsets = useSafeAreaInsets();
  const [message, setMessage] = useState<ToastMessage | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const sequenceCounter = useRef(0);

  const showToast = useCallback<ShowToast>((text) => {
    sequenceCounter.current += 1;
    setMessage({ sequence: sequenceCounter.current, text });
  }, []);

  useEffect(() => {
    if (message === null) {
      return undefined;
    }
    Animated.timing(opacity, {
      toValue: 1,
      duration: FADE_MILLISECONDS,
      useNativeDriver: true,
    }).start();
    const hideTimer = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: FADE_MILLISECONDS,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          setMessage((currentMessage) =>
            currentMessage?.sequence === message.sequence
              ? null
              : currentMessage,
          );
        }
      });
    }, VISIBLE_MILLISECONDS);
    return () => clearTimeout(hideTimer);
  }, [message, opacity]);

  const contextValue = useMemo(() => showToast, [showToast]);

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      {message ? (
        <View
          pointerEvents="none"
          style={[
            styles.layer,
            { bottom: safeAreaInsets.bottom + BOTTOM_OFFSET },
          ]}
        >
          <Animated.View
            accessible
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            style={[
              styles.toast,
              {
                opacity,
                borderRadius: theme.radii.button,
                backgroundColor: theme.colors.textPrimary,
              },
            ]}
          >
            <AppText
              variant="bodySmall"
              weight="semiBold"
              align="center"
              style={{ color: theme.colors.surface }}
            >
              {message.text}
            </AppText>
          </Animated.View>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

/** `const showToast = useToast(); showToast("Property updated");` */
export function useToast(): ShowToast {
  const showToast = useContext(ToastContext);
  if (showToast === null) {
    throw new Error("useToast must be used inside <ToastProvider>.");
  }
  return showToast;
}

const styles = StyleSheet.create({
  layer: {
    position: "absolute",
    left: 20,
    right: 20,
    alignItems: "center",
  },
  toast: { paddingHorizontal: 16, paddingVertical: 12, maxWidth: 420 },
});
