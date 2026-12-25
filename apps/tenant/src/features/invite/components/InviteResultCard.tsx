import {
  AppText,
  Avatar,
  Banner,
  Card,
  initialsOf,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import { generalErrorMessage } from "../../../lib/errors";
import {
  type InviteLookupState,
  inviteRoleAndPlace,
} from "../model/inviteLookup";

interface InviteResultCardProps {
  lookup: InviteLookupState;
  onSignInPress: () => void;
}

/**
 * What the lookup of the typed code found: the "Invite found" card, or the
 * expired, already-used and failed states the design does not draw
 * (TEN-128). A code that is not found is shown on the field itself.
 */
export function InviteResultCard({
  lookup,
  onSignInPress,
}: InviteResultCardProps) {
  const theme = useTheme();

  if (lookup.kind === "found") {
    return (
      <Card
        style={{
          borderColor: theme.colors.status.allow.border,
          borderWidth: 1.5,
        }}
      >
        <View accessible accessibilityRole="summary" style={styles.found}>
          <Avatar
            tone="dark"
            shape="tile"
            initials={initialsOf(lookup.invite.inviterName)}
          />
          <View style={styles.foundText}>
            <AppText variant="meta" weight="bold" tone="allow">
              {copy.joinInvite.inviteFound}
            </AppText>
            <AppText weight="bold">
              {copy.joinInvite.invitedYou(lookup.invite.inviterName)}
            </AppText>
            <AppText variant="label" weight="regular" tone="secondary">
              {inviteRoleAndPlace(lookup.invite)}
            </AppText>
          </View>
        </View>
      </Card>
    );
  }

  if (lookup.kind === "expired") {
    return (
      <Banner
        tone="check"
        announce="alert"
        message={
          lookup.inviterName
            ? copy.joinInvite.expired(lookup.inviterName)
            : copy.joinInvite.expiredNoName
        }
      />
    );
  }

  if (lookup.kind === "alreadyUsed") {
    return (
      <Banner tone="check" announce="alert">
        {copy.joinInvite.alreadyUsed}{" "}
        <AppText
          variant="bodySmall"
          weight="bold"
          tone="check"
          accessibilityRole="link"
          onPress={onSignInPress}
          style={styles.inlineLink}
        >
          {copy.joinInvite.signIn}
        </AppText>
      </Banner>
    );
  }

  if (lookup.kind === "failed") {
    return (
      <Banner
        tone="deny"
        announce="alert"
        message={generalErrorMessage(lookup.error)}
      />
    );
  }

  return null;
}

const styles = StyleSheet.create({
  found: { flexDirection: "row", alignItems: "center", gap: 12 },
  foundText: { flex: 1, gap: 2 },
  inlineLink: { textDecorationLine: "underline" },
});
