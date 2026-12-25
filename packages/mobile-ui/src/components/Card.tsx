import type { ReactNode } from "react";
import { type StyleProp, View, type ViewStyle } from "react-native";
import { useTheme } from "../theme/ThemeProvider";

interface CardProps {
  children: ReactNode;
  /** `hero` uses the 28 pt radius of the dark hero cards. */
  variant?: "standard" | "hero";
  isPadded?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** White card: radius 20, 1 px border. */
export function Card({
  children,
  variant = "standard",
  isPadded = true,
  style,
}: CardProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
          borderWidth: 1,
          borderRadius:
            variant === "hero" ? theme.radii.hero : theme.radii.card,
          padding: isPadded ? theme.spacing.cardPadding : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
