import { Screen, useTheme } from "@gatepass/mobile-ui";
import type { ReactNode } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { fixedHeaderScreenStyle } from "../../../shared/components/fixedHeaderScreen";

interface TabScreenFrameProps {
  /** Fixed above the scroll area, e.g. the header bar of 115. */
  header?: ReactNode;
  children: ReactNode;
  /** Pull to refresh; leave out for a screen with nothing to reload. */
  onRefresh?: () => void;
  isRefreshing?: boolean;
  /** Space between the screen's blocks: 16 pt, or 24 pt on the dashboard. */
  gap?: "section" | "dashboard";
}

/**
 * Frame of a screen that sits above the tab bar (111, 112, 115): safe area
 * at the top only, 20 pt side margins, a scroll area with pull to refresh.
 */
export function TabScreenFrame({
  header,
  children,
  onRefresh,
  isRefreshing = false,
  gap = "section",
}: TabScreenFrameProps) {
  const theme = useTheme();
  return (
    <Screen isScrollable={false} margin="none" edges={["top", "left", "right"]}>
      {header ? (
        <View
          style={[
            // Same top offset as the header of a scrolling `Screen`.
            fixedHeaderScreenStyle,
            { paddingHorizontal: theme.spacing.screenMargin },
          ]}
        >
          {header}
        </View>
      ) : null}
      <ScrollView
        style={styles.fill}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          {
            paddingHorizontal: theme.spacing.screenMargin,
            gap:
              gap === "dashboard"
                ? theme.spacing.dashboardGap
                : theme.spacing.sectionGap,
          },
        ]}
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={onRefresh}
              tintColor={theme.colors.accent}
              colors={[theme.colors.accent]}
            />
          ) : undefined
        }
      >
        {children}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, paddingTop: 12, paddingBottom: 24 },
});
