import type { ColorSchemeName } from "@gatepass/tokens";
import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  type StyleProp,
  StyleSheet,
  View,
  type ViewStyle,
} from "react-native";
import { type Edge, SafeAreaView } from "react-native-safe-area-context";
import { ThemeProvider, useTheme } from "../theme/ThemeProvider";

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

  return (
    <SafeAreaView
      edges={edges}
      style={[styles.frame, { backgroundColor: theme.colors.background }]}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.fill}
      >
        {isScrollable ? (
          <ScrollView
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
            style={[
              styles.footer,
              paddingStyle,
              { borderTopColor: theme.colors.hairline },
            ]}
          >
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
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
