import {
  AppText,
  Avatar,
  ListRow,
  StatusPill,
  initialsOf,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import {
  type Pass,
  type PassStatusChip,
  avatarToneForPassType,
  isPausedByEstate,
  passDisplayName,
  passGateCode,
  passMetaLine,
  passStatusChip,
} from "../model/passView";

interface PassRowProps {
  pass: Pass;
  now: Date;
  /** "Waiting" for a pass made offline that has not synced. */
  statusChip?: PassStatusChip;
  onPress: () => void;
}

/**
 * One pass in the list (17): avatar initials, name, type and window, the
 * status chip and the gate code in Space Grotesk ("—" once it is retired).
 */
export function PassRow({
  pass,
  now,
  statusChip: givenStatusChip,
  onPress,
}: PassRowProps) {
  const theme = useTheme();
  const displayName = passDisplayName(pass);
  const metaLine = passMetaLine(pass, now);
  const statusChip =
    givenStatusChip ??
    (isPausedByEstate(pass)
      ? { label: copy.passes.status.pausedByEstate, tone: "deny" as const }
      : passStatusChip(pass));
  const gateCode = passGateCode(pass);
  return (
    <ListRow
      leading={
        <Avatar
          initials={initialsOf(displayName)}
          tone={avatarToneForPassType(pass.type)}
        />
      }
      title={displayName}
      subtitle={metaLine}
      accessibilityLabel={copy.passes.list.rowLabel(
        displayName,
        metaLine,
        statusChip.label,
      )}
      trailing={
        <View style={styles.trailing}>
          <StatusPill tone={statusChip.tone} label={statusChip.label} />
          <AppText
            accessibilityLabel={
              gateCode
                ? `${copy.passes.gateCodeLabel} ${gateCode.replace(/\s/g, "").split("").join(" ")}`
                : undefined
            }
            style={{
              fontFamily: theme.fonts.numeric.medium,
              fontSize: theme.fontSizes.label,
              fontVariant: ["tabular-nums"],
              color: theme.colors.textSecondary,
            }}
          >
            {gateCode ?? copy.passes.noCode}
          </AppText>
        </View>
      }
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  trailing: { alignItems: "flex-end", gap: 4 },
});
