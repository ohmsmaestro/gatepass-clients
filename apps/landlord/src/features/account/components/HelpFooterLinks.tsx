import { AppText, useTheme } from "@gatepass/mobile-ui";
import { Fragment } from "react";
import { Pressable, StyleSheet, View } from "react-native";

interface HelpFooterLink {
  label: string;
  onPress: () => void;
}

interface HelpFooterLinksProps {
  links: readonly HelpFooterLink[];
  /** " · " between the links. */
  separator: string;
}

const LINK_LINE_HEIGHT = 18;

/** The grey footer line of 146: "Landlord Terms · Privacy notice · Licences". */
export function HelpFooterLinks({ links, separator }: HelpFooterLinksProps) {
  const theme = useTheme();
  const touchPadding = (theme.sizes.touchTarget - LINK_LINE_HEIGHT) / 2;
  return (
    <View style={styles.line}>
      {links.map((link, linkPosition) => (
        <Fragment key={link.label}>
          {linkPosition > 0 ? (
            <AppText variant="meta" tone="secondary">
              {separator}
            </AppText>
          ) : null}
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={link.label}
            hitSlop={{ top: touchPadding, bottom: touchPadding }}
            onPress={link.onPress}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <AppText variant="meta" tone="secondary">
              {link.label}
            </AppText>
          </Pressable>
        </Fragment>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
  },
});
