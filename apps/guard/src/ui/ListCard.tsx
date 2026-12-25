import { useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import type { ReactNode } from "react";
import { type StyleProp, View, type ViewStyle } from "react-native";

interface ListCardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}

/** Dark card with a hairline border that clips its rows (lists on 67, 70, 73). */
export function ListCard({ children, style }: ListCardProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        {
          borderRadius: theme.radii.card,
          borderWidth: 1,
          borderColor: guardDarkColors.border.subtle,
          backgroundColor: guardDarkColors.background.card,
          overflow: "hidden",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
