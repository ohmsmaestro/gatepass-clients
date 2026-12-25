import { AppText, useTheme } from "@gatepass/mobile-ui";

interface EyebrowProps {
  children: string;
}

/** Upper-case, letter-spaced section label at 11 px, as on 70 and 73. */
export function Eyebrow({ children }: EyebrowProps) {
  const theme = useTheme();
  return (
    <AppText
      variant="eyebrow"
      tone="secondary"
      accessibilityRole="header"
      style={{ fontSize: theme.fontSizes.tabLabel }}
    >
      {children}
    </AppText>
  );
}
