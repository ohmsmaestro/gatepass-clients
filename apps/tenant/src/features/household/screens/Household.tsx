// 58 · Household members (Household.dc.html)
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Button,
  HeaderBar,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { StaleDataBanner } from "../../../components/StaleDataBanner";
import { copy } from "../../../copy/en";
import { useCan } from "../../../lib/access";
import { useIsOnline } from "../../../lib/connectivity";
import { AddMemberForm } from "../components/AddMemberForm";
import { MemberCard } from "../components/MemberCard";
import { useHousehold } from "../hooks/useHousehold";
import { memberCards, ownerCard } from "../model/householdView";

/**
 * The people of the home with their permissions. The tenant on the
 * tenancy can invite a member (the form opens in place) and open a
 * member's card to change permissions or remove them; a household member
 * sees the list read-only.
 */
export function Household() {
  const navigation = useTenantNavigation();
  const isOnline = useIsOnline();
  const isOwner = useCan("tenancy.manage");
  const user = useSessionStore((session) => session.user);
  const householdQuery = useHousehold();
  const [isFormOpen, setFormOpen] = useState(false);

  const members = householdQuery.data;
  const cards = [
    // The tenant's own card comes from the session; a member's list has
    // no card for the tenant, whose name the platform does not send them.
    ...(isOwner && user
      ? [ownerCard(`${user.firstName} ${user.lastName}`.trim(), true)]
      : []),
    ...(members ? memberCards(members) : []),
  ];

  return (
    <Screen>
      <HeaderBar
        title={copy.household.list.title}
        onBackPress={() => navigation.goBack()}
      />
      <View style={styles.body}>
        <AppText tone="secondary">{copy.household.list.intro}</AppText>
        {members ? (
          <>
            <StaleDataBanner
              error={householdQuery.error}
              dataUpdatedAt={householdQuery.dataUpdatedAt}
              onRetryPress={() => void householdQuery.refetch()}
            />
            <View
              accessibilityLabel={copy.household.list.listLabel}
              style={styles.cards}
            >
              {cards.map((card) => (
                <MemberCard
                  key={card.key}
                  member={card}
                  onPress={
                    isOwner && card.memberId !== null
                      ? () =>
                          navigation.navigate("MemberSheet", {
                            memberId: card.memberId ?? "",
                          })
                      : undefined
                  }
                />
              ))}
            </View>
            {!isOwner ? null : isFormOpen ? (
              <AddMemberForm
                onCancel={() => setFormOpen(false)}
                onInvited={(inviteAnswer, grants) => {
                  setFormOpen(false);
                  navigation.navigate("MemberInvited", {
                    memberName: inviteAnswer.member.name,
                    canCreatePasses: grants.canCreatePasses,
                    getsGateRequests: grants.getsGateRequests,
                    expiresAt: inviteAnswer.invite.expiresAt,
                  });
                }}
              />
            ) : (
              <View style={styles.add}>
                <Button
                  label={copy.household.list.addMember}
                  variant="secondary"
                  disabled={!isOnline}
                  onPress={() => setFormOpen(true)}
                />
                {!isOnline ? (
                  <AppText variant="meta" tone="secondary" align="center">
                    {copy.household.list.needsInternet}
                  </AppText>
                ) : null}
              </View>
            )}
          </>
        ) : householdQuery.isError ? (
          <LoadFailedState
            title={copy.household.list.errorTitle}
            error={householdQuery.error}
            onRetryPress={() => void householdQuery.refetch()}
            isRetrying={householdQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={copy.household.list.loadingLabel}>
            <View style={styles.cards}>
              <SkeletonBlock height={104} shape="card" />
              <SkeletonBlock height={104} shape="card" />
              <SkeletonBlock height={104} shape="card" />
            </View>
          </SkeletonGroup>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, paddingBottom: 24 },
  cards: { gap: 12 },
  add: { gap: 8 },
});
