import { formatNaira, maskMeterNumber } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  HeaderBar,
  Icon,
  type IconName,
  TextLink,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { analytics } from "../../../lib/analytics";
import { copy } from "../../../copy/en";
import { copyToClipboard, openShareSheet } from "../../../lib/externalLinks";
import type { Meter, PowerPurchase } from "../api/powerApi";
import { useReadAloud } from "../hooks/useReadAloud";
import {
  deliveredInSeconds,
  formatUnits,
  spokenTokenGroups,
  tokenGroups,
  tokenShareText,
} from "../model/power";

/** How long the "Copy" tile says "Copied". */
const COPIED_MILLISECONDS = 2_000;

interface TokenReadyViewProps {
  /** A delivered purchase; its token is never logged. */
  purchase: PowerPurchase;
  /** The meter the token is for; left out when it is no longer saved. */
  meter: Meter | undefined;
  /** The token comes from this phone because the platform cannot be reached. */
  isSavedCopy: boolean;
  onBackPress: () => void;
  onDonePress: () => void;
  onAddMeterPress: () => void;
}

/**
 * State C of 46, drawn inside `Screen scheme="power"`: the 20-digit token
 * in five groups of four, the units and value, and "Copy", "Read aloud"
 * and "Share".
 */
export function TokenReadyView({
  purchase,
  meter,
  isSavedCopy,
  onBackPress,
  onDonePress,
  onAddMeterPress,
}: TokenReadyViewProps) {
  const theme = useTheme();
  const showToast = useToast();
  const { isAvailable: canReadAloud, readAloud } = useReadAloud();
  const [hasCopied, setHasCopied] = useState(false);

  useEffect(() => {
    if (!hasCopied) {
      return undefined;
    }
    const timeoutHandle = setTimeout(
      () => setHasCopied(false),
      COPIED_MILLISECONDS,
    );
    return () => clearTimeout(timeoutHandle);
  }, [hasCopied]);

  const token = purchase.token ?? "";
  const digitGroups = tokenGroups(token);
  const spokenGroups = spokenTokenGroups(token);
  const seconds = deliveredInSeconds(purchase);

  async function copyToken() {
    if (await copyToClipboard(digitGroups.join(" "))) {
      analytics.track("power_token_action", { action: "copy" });
      setHasCopied(true);
    } else {
      showToast(copy.power.token.copyFailed);
    }
  }

  const tiles: {
    key: string;
    label: string;
    icon: IconName;
    isHighlighted: boolean;
    onPress: () => void;
  }[] = [
    {
      key: "copy",
      label: hasCopied ? copy.power.token.copied : copy.power.token.copy,
      icon: hasCopied ? "check" : "copy",
      isHighlighted: hasCopied,
      onPress: () => void copyToken(),
    },
    ...(canReadAloud
      ? [
          {
            key: "readAloud",
            label: copy.power.token.readAloud,
            icon: "message" as const,
            isHighlighted: false,
            onPress: () => {
              analytics.track("power_token_action", { action: "read_aloud" });
              void readAloud(spokenGroups);
            },
          },
        ]
      : []),
    {
      key: "share",
      label: copy.power.token.share,
      icon: "share",
      isHighlighted: false,
      onPress: () => {
        analytics.track("power_token_action", { action: "share" });
        void openShareSheet(tokenShareText(purchase, meter));
      },
    },
  ];

  return (
    <>
      <HeaderBar
        backAccessibilityLabel={copy.common.back}
        onBackPress={onBackPress}
        rightSlot={
          <Button
            variant="text"
            dimension="small"
            isBlock={false}
            label={copy.power.token.done}
            onPress={onDonePress}
          />
        }
      />
      <View style={styles.content}>
        <View style={styles.words}>
          <AppText variant="heading" accessibilityRole="header">
            {copy.power.token.heading}
          </AppText>
          <AppText variant="body" tone="secondary">
            {seconds === null
              ? copy.power.token.deliveredNoTime
              : copy.power.token.delivered(seconds)}
          </AppText>
        </View>
        {isSavedCopy ? (
          <Banner
            tone="check"
            variant="row"
            message={copy.power.token.savedCopy}
          />
        ) : null}
        <View
          style={[
            styles.tokenCard,
            {
              borderRadius: theme.radii.card,
              backgroundColor: theme.colors.surface,
              padding: theme.spacing.cardPadding,
            },
          ]}
        >
          <AppText variant="eyebrow" tone="accent">
            {copy.power.token.tokenEyebrow}
          </AppText>
          <View
            accessible
            accessibilityLabel={copy.power.token.tokenLabel(
              spokenGroups.join(". "),
            )}
            style={styles.groups}
          >
            {digitGroups.map((digitGroup, groupIndex) => (
              <View
                // The groups of one token never reorder, and two can be equal.
                key={groupIndex}
                style={[
                  styles.group,
                  groupIndex === digitGroups.length - 1 &&
                  digitGroups.length % 2 === 1
                    ? styles.lastGroup
                    : null,
                  {
                    borderRadius: theme.radii.button,
                    backgroundColor: theme.colors.background,
                  },
                ]}
              >
                <AppText
                  style={{
                    fontFamily: theme.fonts.numeric.bold,
                    fontSize: theme.fontSizes.flowHeading,
                    letterSpacing: 4,
                    color: theme.colors.textPrimary,
                  }}
                >
                  {digitGroup}
                </AppText>
              </View>
            ))}
          </View>
          <View style={styles.facts}>
            {purchase.unitsKwh !== null ? (
              <AppText
                style={{
                  fontFamily: theme.fonts.numeric.semiBold,
                  fontSize: theme.fontSizes.bodySmall,
                  color: theme.colors.accent,
                }}
              >
                {formatUnits(purchase.unitsKwh)}
              </AppText>
            ) : null}
            <AppText
              style={{
                fontFamily: theme.fonts.numeric.semiBold,
                fontSize: theme.fontSizes.bodySmall,
                color: theme.colors.textPrimary,
              }}
            >
              {formatNaira(purchase.amountKobo)}
            </AppText>
            {meter ? (
              <AppText variant="bodySmall" tone="secondary">
                {copy.power.token.meter(maskMeterNumber(meter.meterNumber))}
              </AppText>
            ) : null}
            <View style={styles.addMeter}>
              <TextLink
                label={copy.power.token.addMeter}
                onPress={onAddMeterPress}
              />
            </View>
          </View>
        </View>
        <View style={styles.tiles}>
          {tiles.map((tile) => {
            const tileColor = tile.isHighlighted
              ? theme.colors.accent
              : theme.colors.textPrimary;
            return (
              <Pressable
                key={tile.key}
                accessibilityRole="button"
                accessibilityLabel={tile.label}
                onPress={tile.onPress}
                style={[
                  styles.tile,
                  {
                    borderRadius: theme.radii.button,
                    borderColor: tile.isHighlighted
                      ? theme.colors.accent
                      : theme.colors.surface,
                    backgroundColor: theme.colors.surface,
                  },
                ]}
              >
                <Icon name={tile.icon} size={22} color={tileColor} />
                <AppText
                  variant="label"
                  weight="semiBold"
                  style={{ color: tileColor }}
                >
                  {tile.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        <AppText variant="meta" tone="secondary" align="center">
          {copy.power.token.footer(purchase.reference)}
        </AppText>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingBottom: 24 },
  words: { gap: 6 },
  tokenCard: { gap: 14 },
  groups: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  group: {
    flexBasis: "45%",
    flexGrow: 1,
    alignItems: "center",
    paddingVertical: 14,
  },
  lastGroup: { flexBasis: "100%" },
  facts: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: 14,
    rowGap: 6,
  },
  addMeter: { marginLeft: "auto" },
  tiles: { flexDirection: "row", gap: 10 },
  tile: {
    flex: 1,
    minHeight: 76,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
  },
});
