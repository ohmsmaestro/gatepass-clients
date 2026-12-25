import {
  AppText,
  Avatar,
  Button,
  Icon,
  initialsOf,
  StatusPill,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import {
  isTenantInviteActionable,
  TENANT_INVITE_STATUS_TONES,
  type TenantInvite,
  tenantInviteDetail,
} from "../model/tenantInviteList";

interface TenantInviteRowProps {
  invite: TenantInvite;
  /** Off for a role that may not invite tenants: the row only informs. */
  canManage: boolean;
  isResending: boolean;
  /** Another request for an invite is running: the buttons wait. */
  isBusy: boolean;
  onResendPress: () => void;
  onCancelPress: () => void;
}

/**
 * One invite on 121: initials, name, "unit, property · event", status
 * chip, and "Resend" / "Cancel" under waiting and expired invites.
 */
export function TenantInviteRow({
  invite,
  canManage,
  isResending,
  isBusy,
  onResendPress,
  onCancelPress,
}: TenantInviteRowProps) {
  const theme = useTheme();
  const fullName = `${invite.firstName} ${invite.lastName}`.trim();
  return (
    <View style={styles.row}>
      <View style={styles.summary}>
        <Avatar
          initials={initialsOf(fullName)}
          tone="tint"
          dimension="compact"
        />
        <View style={styles.text}>
          <AppText weight="bold" numberOfLines={1}>
            {fullName}
          </AppText>
          <AppText variant="bodySmall" tone="secondary" numberOfLines={2}>
            {tenantInviteDetail(invite)}
          </AppText>
        </View>
        <StatusPill
          tone={TENANT_INVITE_STATUS_TONES[invite.status]}
          label={copy.labels.inviteStatus[invite.status]}
        />
      </View>
      {canManage && isTenantInviteActionable(invite) ? (
        <View style={styles.actions}>
          <Button
            label={copy.s121.resend}
            variant="secondary"
            dimension="small"
            isBlock={false}
            isLoading={isResending}
            disabled={isBusy}
            leadingIcon={
              <Icon
                name="repeat"
                size={theme.sizes.iconSmall}
                color={theme.colors.textPrimary}
              />
            }
            accessibilityLabel={`${copy.s121.resend}, ${fullName}`}
            onPress={onResendPress}
          />
          <Button
            label={copy.s121.cancel}
            variant="destructiveOutline"
            dimension="small"
            isBlock={false}
            disabled={isBusy}
            accessibilityLabel={`${copy.s121.cancel}, ${fullName}`}
            onPress={onCancelPress}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { padding: 16, gap: 12 },
  summary: { flexDirection: "row", alignItems: "center", gap: 12 },
  text: { flex: 1, gap: 2 },
  actions: { flexDirection: "row", gap: 8, paddingLeft: 52 },
});
