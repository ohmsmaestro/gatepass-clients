import { statusColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { Icon, type IconName } from "./Icon";

export interface TabBarItem {
  key: string;
  label: string;
  icon: IconName;
}

interface TabBarProps {
  /** Names the bar for screen readers: "Tabs". */
  accessibilityLabel: string;
  items: readonly TabBarItem[];
  activeKey: string;
  onItemPress: (itemKey: string) => void;
  onItemLongPress?: (itemKey: string) => void;
}

/** Height of the bar above the home indicator: 84 pt less the 34 pt safe area. */
const BAR_CONTENT_HEIGHT = 50;
const BAR_BACKGROUND_OPACITY = 0.96;
/** Bottom padding on phones without a home indicator. */
const MINIMUM_BOTTOM_PADDING = 8;

/**
 * The design's bottom tab bar: 84 pt high including the safe area, white at
 * 96%, top border, equal columns of a 24 pt icon over an 11 pt label. The
 * current item is green with a pale green icon fill; the others are grey.
 * Presentation only: the app's tab navigator supplies the items and handlers.
 */
export function TabBar({
  accessibilityLabel,
  items,
  activeKey,
  onItemPress,
  onItemLongPress,
}: TabBarProps) {
  const theme = useTheme();
  const safeAreaInsets = useSafeAreaInsets();
  const bottomInset = Math.max(safeAreaInsets.bottom, MINIMUM_BOTTOM_PADDING);
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.bar,
        {
          minHeight: BAR_CONTENT_HEIGHT + bottomInset,
          paddingBottom: bottomInset,
          borderTopColor: theme.colors.border,
        },
      ]}
    >
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            backgroundColor: theme.colors.surface,
            opacity: BAR_BACKGROUND_OPACITY,
          },
        ]}
      />
      {items.map((item) => {
        const isActive = item.key === activeKey;
        const itemColor = isActive
          ? theme.colors.accent
          : theme.colors.textSecondary;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: isActive }}
            onPress={() => onItemPress(item.key)}
            onLongPress={
              onItemLongPress ? () => onItemLongPress(item.key) : undefined
            }
            style={styles.item}
          >
            <Icon
              name={item.icon}
              color={itemColor}
              fillColor={isActive ? statusColors.allow.tint : undefined}
            />
            <AppText
              weight={isActive ? "bold" : "semiBold"}
              numberOfLines={1}
              style={{ color: itemColor, fontSize: theme.fontSizes.tabLabel }}
            >
              {item.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderTopWidth: 1,
  },
  item: {
    flex: 1,
    minHeight: BAR_CONTENT_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingTop: 6,
  },
});
