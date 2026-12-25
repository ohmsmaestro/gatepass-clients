// 137 · Landlord account (LandlordAccount.dc.html)
import { formatPhone } from "@gatepass/core";
import {
  AppText,
  Card,
  Icon,
  LargeTitleHeader,
  ListCard,
  StatusPill,
  TextLink,
  useTheme,
} from "@gatepass/mobile-ui";
import { useSessionStore } from "@gatepass/mobile-shell";
import { accentColors } from "@gatepass/tokens";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useLandlordDestinations } from "../../../navigation/destinations";
import { useLandlordContext } from "../../../shared/access/can";
import { LandlordContextSheet } from "../../../shared/bootstrap/LandlordContextChooser";
import { listLandlordContexts } from "../../../shared/bootstrap/landlordContext";
import { useVerifiedIdentityStore } from "../../../shared/bootstrap/registrationDraft";
import { copy } from "../../../shared/copy/en";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import { TabScreenFrame } from "../../portfolio";
import { AccountRow } from "../components/AccountRow";
import { ProfileAvatar } from "../components/ProfileAvatar";
import { useAccountOverview } from "../hooks/useAccountOverview";
import { caretakerAbilityLines } from "../model/accountOverview";

const PROFILE_AVATAR_EDGE_LENGTH = 56;

/**
 * Account tab: who is signed in and the ways into money settings (133,
 * 135), tenant and team tools (126, 121, 138) and settings (142). "Edit"
 * opens 140; "Verify identity" opens 107; a payout account that is not
 * set up opens 109. A caretaker sees the profile card, a card with what
 * the landlord lets them do, and "Settings" only.
 */
export function AccountScreen() {
  const theme = useTheme();
  const destinations = useLandlordDestinations();
  const user = useSessionStore((session) => session.user);
  const memberships = useSessionStore((session) => session.memberships);
  const landlordContext = useLandlordContext();
  const identityMethod = useVerifiedIdentityStore(
    (identity) => identity.method,
  );
  const { lines, kycStatus, staleError, dataUpdatedAt, refresh } =
    useAccountOverview();
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);
  const [isContextSheetOpen, setIsContextSheetOpen] = useState(false);

  const pullToRefresh = () => {
    setIsPullRefreshing(true);
    void refresh().finally(() => setIsPullRefreshing(false));
  };

  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() : "";
  const phone = user?.phone ? formatPhone(user.phone) : user?.phoneMasked;
  const estateName = landlordContext?.estateName;
  const canSwitchContext = listLandlordContexts(memberships).length > 1;
  // A caretaker context shows the caretaker view; without a session (design
  // preview only) the landlord's rows are drawn.
  const caretakerContext =
    landlordContext?.role === "CARETAKER" ? landlordContext : null;

  const estatePill = estateName ? (
    <View
      style={[
        styles.estatePill,
        {
          borderRadius: theme.radii.pill,
          backgroundColor: accentColors.purple.background,
        },
      ]}
    >
      <AppText
        variant="meta"
        weight="semiBold"
        numberOfLines={1}
        style={{ color: accentColors.purple.text }}
      >
        {estateName}
      </AppText>
      {canSwitchContext ? (
        <Icon name="chevronDown" size={14} color={accentColors.purple.text} />
      ) : null}
    </View>
  ) : null;

  return (
    <TabScreenFrame onRefresh={pullToRefresh} isRefreshing={isPullRefreshing}>
      <LargeTitleHeader title={copy.s137.title} />
      <StaleDataBanner
        error={staleError}
        dataUpdatedAt={dataUpdatedAt}
        onRetryPress={pullToRefresh}
      />
      <Card>
        <View style={styles.profile}>
          <ProfileAvatar
            fullName={fullName}
            photoUri={user?.photoUrl}
            edgeLength={PROFILE_AVATAR_EDGE_LENGTH}
          />
          <View style={styles.profileText}>
            <AppText variant="bodyLarge" weight="bold" numberOfLines={1}>
              {fullName}
            </AppText>
            {phone ? (
              <AppText variant="bodySmall" tone="secondary">
                {phone}
              </AppText>
            ) : null}
            <View style={styles.pills}>
              {kycStatus === "VERIFIED" ? (
                <StatusPill
                  tone="allow"
                  label={
                    identityMethod === "NIN"
                      ? copy.s137.ninVerified
                      : copy.s137.bvnVerified
                  }
                />
              ) : kycStatus !== null ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={copy.s137.verifyIdentity}
                  hitSlop={12}
                  onPress={() => destinations.openKyc()}
                >
                  <StatusPill tone="check" label={copy.s137.verifyIdentity} />
                </Pressable>
              ) : null}
              {estatePill && canSwitchContext ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={estateName}
                  accessibilityHint={copy.s137.switchAccountHint}
                  hitSlop={12}
                  onPress={() => setIsContextSheetOpen(true)}
                >
                  {estatePill}
                </Pressable>
              ) : (
                estatePill
              )}
            </View>
          </View>
          <TextLink
            label={copy.s137.edit}
            accessibilityLabel={copy.s137.editProfile}
            hitSlop={12}
            onPress={() => destinations.openProfile()}
          />
        </View>
      </Card>

      {caretakerContext ? (
        <Card>
          <View style={styles.caretaker}>
            <AppText variant="bodyLarge" weight="bold">
              {copy.s137.caretakerFor(caretakerContext.landlordName)}
            </AppText>
            {caretakerAbilityLines(caretakerContext.permissions).map(
              (abilityLine) => (
                <View key={abilityLine} style={styles.ability}>
                  <Icon
                    name="check"
                    size={theme.sizes.iconSmall}
                    color={theme.colors.accent}
                  />
                  <AppText variant="bodySmall" style={styles.abilityText}>
                    {abilityLine}
                  </AppText>
                </View>
              ),
            )}
            <AppText variant="meta" tone="secondary">
              {copy.s137.caretakerAbilitiesNote}
            </AppText>
          </View>
        </Card>
      ) : (
        <>
          <View style={styles.group}>
            <AppText variant="eyebrow" tone="secondary">
              {copy.s137.money}
            </AppText>
            <ListCard accessibilityLabel={copy.s137.money}>
              <AccountRow
                icon="bank"
                title={copy.s137.payoutAccount}
                subLine={lines.payoutAccount}
                onPress={() =>
                  lines.isPayoutAccountSet
                    ? destinations.openPayoutAccount()
                    : destinations.openPayoutSetup()
                }
              />
              <AccountRow
                icon="cash"
                title={copy.s137.settlements}
                subLine={lines.settlements}
                onPress={() => destinations.openSettlements()}
              />
            </ListCard>
          </View>
          <View style={styles.group}>
            <AppText variant="eyebrow" tone="secondary">
              {copy.s137.tenantsAndTeam}
            </AppText>
            <ListCard accessibilityLabel={copy.s137.tenantsAndTeam}>
              <AccountRow
                icon="bell"
                title={copy.s137.automaticReminders}
                subLine={lines.reminders}
                pill={
                  lines.areRemindersOn === null
                    ? undefined
                    : lines.areRemindersOn
                      ? { label: copy.s137.on, tone: "allow" }
                      : { label: copy.s137.off, tone: "neutral" }
                }
                onPress={() => destinations.openReminders()}
              />
              <AccountRow
                icon="ticket"
                title={copy.s137.tenantInvites}
                subLine={lines.tenantInvites}
                onPress={() => destinations.openTenantInvites()}
              />
              <AccountRow
                icon="people"
                title={copy.s137.caretakers}
                subLine={lines.caretakers}
                onPress={() => destinations.openCaretakers()}
              />
            </ListCard>
          </View>
        </>
      )}

      <ListCard>
        <AccountRow
          icon="gear"
          title={copy.s137.settings}
          subLine={copy.s137.settingsDetail}
          onPress={() => destinations.openSettings()}
        />
      </ListCard>

      <LandlordContextSheet
        isOpen={isContextSheetOpen}
        onClose={() => setIsContextSheetOpen(false)}
      />
    </TabScreenFrame>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  profileText: { flex: 1, gap: 2 },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingTop: 6 },
  estatePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  group: { gap: 8 },
  caretaker: { gap: 10 },
  ability: { flexDirection: "row", alignItems: "center", gap: 10 },
  abilityText: { flex: 1 },
});
