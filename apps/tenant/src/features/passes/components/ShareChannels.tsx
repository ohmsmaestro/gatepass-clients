import { AppText, Icon, type IconName, useTheme } from "@gatepass/mobile-ui";
import { accentColors, coreColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";

export type ShareChannelKey = "WHATSAPP" | "SMS" | "COPY_LINK" | "OTHER";

interface ShareChannelsProps {
  onChannelPress: (channel: ShareChannelKey) => void;
  /** Channels that cannot be used now, each with the hint under its label. */
  disabledChannels?: Partial<Record<ShareChannelKey, string>>;
}

const CHANNELS: readonly {
  key: ShareChannelKey;
  label: string;
  icon: IconName;
}[] = [
  { key: "WHATSAPP", label: copy.passes.share.whatsApp, icon: "chat" },
  { key: "SMS", label: copy.passes.share.sms, icon: "message" },
  { key: "COPY_LINK", label: copy.passes.share.copyLink, icon: "copy" },
  { key: "OTHER", label: copy.passes.share.more, icon: "moreHorizontal" },
];

const TILE_EDGE = 56;

/** The four share buttons of 20: WhatsApp (green), SMS, Copy link, More. */
export function ShareChannels({
  onChannelPress,
  disabledChannels = {},
}: ShareChannelsProps) {
  const theme = useTheme();
  return (
    <View accessibilityLabel={copy.passes.share.channelsLabel} style={styles.row}>
      {CHANNELS.map((channel) => {
        const disabledHint = disabledChannels[channel.key];
        const isDisabled = disabledHint !== undefined;
        const isWhatsApp = channel.key === "WHATSAPP";
        return (
          <Pressable
            key={channel.key}
            accessibilityRole="button"
            accessibilityLabel={
              isDisabled ? `${channel.label}. ${disabledHint}` : channel.label
            }
            accessibilityState={{ disabled: isDisabled }}
            disabled={isDisabled}
            onPress={() => onChannelPress(channel.key)}
            style={({ pressed }) => [
              styles.channel,
              {
                opacity: isDisabled ? 0.45 : 1,
                transform: [{ scale: pressed ? theme.motion.pressScale : 1 }],
              },
            ]}
          >
            <View
              style={[
                styles.tile,
                {
                  borderRadius: theme.radii.button,
                  backgroundColor: isWhatsApp
                    ? accentColors.whatsApp
                    : theme.colors.surface,
                },
              ]}
            >
              <Icon
                name={channel.icon}
                size={24}
                color={isWhatsApp ? coreColors.white : theme.colors.textPrimary}
              />
            </View>
            <AppText variant="meta" weight="semiBold" align="center">
              {channel.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  channel: { flex: 1, alignItems: "center", gap: 6, minHeight: 48 },
  tile: {
    width: TILE_EDGE,
    height: TILE_EDGE,
    alignItems: "center",
    justifyContent: "center",
  },
});
