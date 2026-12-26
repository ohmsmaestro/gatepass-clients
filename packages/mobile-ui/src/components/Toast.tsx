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
import { accentColors, radii, statusColors } from "@gatepass/tokens";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";

/**
 * `neutral` is the plain dark toast; `success` leads with a green tick;
 * `error` leads with a red mark and may carry an action ("Try again").
 */
export type ToastTone = "neutral" | "success" | "error";

export interface ToastOptions {
  tone?: ToastTone;
  /** A button at the end of the toast: "Try again". */
  action?: { label: string; onPress: () => void };
}

interface ToastMessage extends ToastOptions {
  /** Changes with every toast, so the same words can be shown twice. */
  sequence: number;
  text: string;
}

export type ShowToast = (text: string, options?: ToastOptions) => void;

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

  const showToast = useCallback<ShowToast>((text, options) => {
    sequenceCounter.current += 1;
    setMessage({ sequence: sequenceCounter.current, text, ...options });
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
          // Only a toast with an action takes touches; the rest pass through.
          pointerEvents={message.action ? "box-none" : "none"}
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
            {message.tone === "success" || message.tone === "error" ? (
              <View
                style={[
                  styles.toneDot,
                  {
                    backgroundColor:
                      message.tone === "success"
                        ? statusColors.allow.solid
                        : accentColors.unreadDot,
                  },
                ]}
              />
            ) : null}
            <AppText
              variant="bodySmall"
              weight="semiBold"
              align={message.action || message.tone ? "left" : "center"}
              style={[styles.text, { color: theme.colors.surface }]}
            >
              {message.text}
            </AppText>
            {message.action ? (
              <Pressable
                accessibilityRole="button"
                hitSlop={12}
                onPress={() => {
                  const { onPress } = message.action ?? {};
                  setMessage(null);
                  onPress?.();
                }}
              >
                <AppText
                  variant="bodySmall"
                  weight="bold"
                  style={{ color: theme.colors.surface }}
                >
                  {message.action.label}
                </AppText>
              </Pressable>
            ) : null}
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
  toast: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    maxWidth: 420,
  },
  toneDot: { width: 8, height: 8, borderRadius: radii.pill },
  text: { flexShrink: 1 },
});
