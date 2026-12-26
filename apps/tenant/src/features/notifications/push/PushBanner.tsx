import { AppText, Icon, useTheme } from "@gatepass/mobile-ui";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { openDeepLink } from "../../../app/navigation/deepLinks";
import { copy } from "../../../copy/en";
import { useForegroundPushStore } from "./foregroundPush";

/** How long a banner stays before it leaves by itself. */
const VISIBLE_MILLISECONDS = 6_000;

/**
 * The in-app banner of a push that arrived while the app is open (TEN-113,
 * SYSTEM_DESIGN 9.2): the OS banner is suppressed and this one is drawn
 * above the navigator. A tap opens what the push is about. Not designed:
 * drawn as the design's notice card.
 */
export function PushBanner() {
  const theme = useTheme();
  const safeAreaInsets = useSafeAreaInsets();
  const banner = useForegroundPushStore((state) => state.banner);
  const dismiss = useForegroundPushStore((state) => state.dismiss);

  useEffect(() => {
    if (banner === null) {
      return undefined;
    }
    const hideTimer = setTimeout(dismiss, VISIBLE_MILLISECONDS);
    return () => clearTimeout(hideTimer);
  }, [banner, dismiss]);

  if (banner === null) {
    return null;
  }
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.layer,
        { top: safeAreaInsets.top + theme.spacing.extraSmall },
      ]}
    >
      <View
        style={[
          styles.card,
          {
            borderRadius: theme.radii.card,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.notifications.push.bannerLabel(
            banner.body ? `${banner.title}. ${banner.body}` : banner.title,
          )}
          accessibilityLiveRegion="polite"
          onPress={() => {
            dismiss();
            openDeepLink(banner.link, { tenancyId: banner.tenancyId });
          }}
          style={[styles.words, { padding: theme.spacing.cardPadding }]}
        >
          <AppText variant="bodySmall" weight="semiBold" numberOfLines={1}>
            {banner.title}
          </AppText>
          {banner.body ? (
            <AppText variant="bodySmall" tone="secondary" numberOfLines={2}>
              {banner.body}
            </AppText>
          ) : null}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={copy.notifications.push.dismissBanner}
          hitSlop={8}
          onPress={dismiss}
          style={styles.close}
        >
          <Icon
            name="close"
            size={theme.sizes.iconSmall}
            color={theme.colors.textSecondary}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 10,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
  },
  words: {
    flex: 1,
    gap: 2,
  },
  close: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
});
