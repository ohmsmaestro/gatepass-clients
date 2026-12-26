// 13 · Review your tenancy invite (InviteReview.dc.html)
import type { AppError } from "@gatepass/api-client";
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Avatar,
  Banner,
  Button,
  Card,
  KeyValueRows,
  ProgressSegments,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  StatusPill,
  TextLink,
  initialsOf,
} from "@gatepass/mobile-ui";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { useOnboardingProgress } from "../../../app/onboardingProgress";
import { findInvitedTenancy } from "../../../app/onboardingSteps";
import { copy } from "../../../copy/en";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { useInviteProposalWatch } from "../../../data/realtime";
import {
  noteProposalUpdated,
  useProposalUpdatesStore,
} from "../../../state/proposalUpdates";
import { useSignOut } from "../../auth/shared";
import {
  useConfirmTenancyInvite,
  useTenancyInvite,
} from "../hooks/useTenancyInvite";
import {
  landlordVerificationLabel,
  tenancyTermRows,
  unitAndEstate,
} from "../model/tenancyTerms";

/** While a suggestion waits for the landlord, the invite is read again this often. */
const WAITING_REFRESH_MILLISECONDS = 30_000;

export function InviteReview() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"InviteReview">();
  const memberships = useSessionStore((session) => session.memberships);
  const isOnboarding = useSessionStore(
    (session) => session.status === "onboarding",
  );
  const invitedTenancy = memberships
    ? findInvitedTenancy(memberships)
    : undefined;
  const inviteId = route.params?.inviteId ?? invitedTenancy?.inviteId;
  const hasPendingSuggestion = route.params?.hasPendingSuggestion === true;

  const inviteQuery = useTenancyInvite(inviteId, {
    refetchIntervalMilliseconds: hasPendingSuggestion
      ? WAITING_REFRESH_MILLISECONDS
      : undefined,
  });
  const confirmInvite = useConfirmTenancyInvite();
  const signOut = useSignOut();
  const { finishOnboarding } = useOnboardingProgress();
  const [confirmError, setConfirmError] = useState<AppError | null>(null);

  const tenancyInvite = inviteQuery.data;

  // "Confirm tenancy" stays off while the suggestion waits (TEN-135). It
  // comes back when the landlord answers: the live `proposal.updated`
  // message, or terms on the invite that are no longer the ones the
  // suggestion was made against.
  const proposalUpdateCount = useProposalUpdatesStore(
    (proposalUpdates) => proposalUpdates.updateCount,
  );
  // Before the home is confirmed the app's own live connection is not
  // running (or follows another home), so this screen listens itself.
  const invitedTenancyId = memberships?.tenancies.find(
    (tenancy) => tenancy.inviteId === inviteId && tenancy.status === "INVITED",
  )?.tenancyId;
  useInviteProposalWatch(
    invitedTenancyId,
    hasPendingSuggestion,
    noteProposalUpdated,
  );
  const waitingSince = useRef<{
    proposalUpdateCount: number;
    termsId: string | undefined;
  } | null>(null);
  const termsId = tenancyInvite?.terms.id;
  const refetchInvite = inviteQuery.refetch;
  useEffect(() => {
    if (!hasPendingSuggestion) {
      waitingSince.current = null;
      return;
    }
    if (waitingSince.current === null) {
      waitingSince.current = { proposalUpdateCount, termsId };
      return;
    }
    const hasLandlordAnswered =
      proposalUpdateCount !== waitingSince.current.proposalUpdateCount ||
      (termsId !== undefined &&
        waitingSince.current.termsId !== undefined &&
        termsId !== waitingSince.current.termsId);
    if (hasLandlordAnswered) {
      waitingSince.current = null;
      void refetchInvite();
      navigation.setParams({ hasPendingSuggestion: false });
    } else if (waitingSince.current.termsId === undefined) {
      waitingSince.current = { proposalUpdateCount, termsId };
    }
  }, [
    hasPendingSuggestion,
    proposalUpdateCount,
    termsId,
    refetchInvite,
    navigation,
  ]);
  const loadError = inviteQuery.error ? toAppError(inviteQuery.error) : null;
  const isExpired =
    loadError?.code === "INVITE_EXPIRED" ||
    confirmError?.code === "INVITE_EXPIRED";

  function leave() {
    if (isOnboarding) {
      finishOnboarding();
    } else {
      navigation.goBack();
    }
  }

  function handleConfirmPress() {
    if (inviteId === undefined || tenancyInvite === undefined) {
      return;
    }
    setConfirmError(null);
    const hasAgreement = tenancyInvite.documents.some(
      (tenancyDocument) => tenancyDocument.type === "AGREEMENT",
    );
    confirmInvite.mutate(
      { inviteId, signAgreement: hasAgreement },
      {
      onSuccess(tenancy) {
        navigation.replace("TenancyLinked", {
          unitLabel: tenancy.unit.label,
          estateName:
            tenancyInvite.unit.estateName ?? invitedTenancy?.estateName,
          landlordName: tenancy.landlord.name,
          nextDueOn: tenancy.nextDueOn ?? undefined,
        });
      },
      onError(thrownValue) {
        const error = toAppError(thrownValue);
        if (error.code === "TENANCY_ALREADY_CONFIRMED") {
          // Confirmed before (a second tap, or another phone): same outcome.
          navigation.replace("TenancyLinked", {
            unitLabel: tenancyInvite.unit.label,
            estateName:
              tenancyInvite.unit.estateName ?? invitedTenancy?.estateName,
            landlordName: tenancyInvite.landlord.name,
          });
          return;
        }
        setConfirmError(error);
      },
      },
    );
  }

  if (inviteId === undefined) {
    return (
      <Screen margin="flow">
        <View style={styles.centre}>
          <AppText tone="secondary" align="center">
            {copy.inviteReview.noInvite}
          </AppText>
          <Button label={copy.inviteReview.goHome} onPress={leave} />
        </View>
      </Screen>
    );
  }

  if (isExpired) {
    const landlordName = tenancyInvite?.landlord.name;
    return (
      <Screen margin="flow">
        <View style={styles.centre}>
          <Banner
            tone="check"
            announce="alert"
            message={
              landlordName
                ? copy.inviteReview.expired(landlordName)
                : copy.inviteReview.expiredNoName
            }
          />
          <Button
            label={copy.inviteReview.backToStart}
            variant="secondary"
            isLoading={signOut.isPending}
            // Onboarding cannot go on without an invite: back to Sign in.
            onPress={() => (isOnboarding ? signOut.mutate({}) : leave())}
          />
        </View>
      </Screen>
    );
  }

  if (tenancyInvite === undefined) {
    return (
      <Screen margin="flow">
        <View style={styles.centre}>
          {loadError ? (
            <>
              <Banner
                tone="deny"
                announce="alert"
                message={`${copy.inviteReview.loadFailed} ${generalErrorMessage(loadError)}`}
              />
              <Button
                label={copy.common.tryAgain}
                isLoading={inviteQuery.isFetching}
                onPress={() => void inviteQuery.refetch()}
              />
            </>
          ) : (
            <SkeletonGroup accessibilityLabel={copy.inviteReview.loading}>
              <View style={styles.skeleton}>
                <SkeletonBlock height={28} width="80%" />
                <SkeletonBlock height={16} width="60%" />
                <SkeletonBlock height={320} shape="card" />
              </View>
            </SkeletonGroup>
          )}
        </View>
      </Screen>
    );
  }

  const { landlord, unit } = tenancyInvite;

  return (
    <Screen
      margin="flow"
      footer={
        <View style={styles.actions}>
          {confirmError ? (
            <Banner
              tone="deny"
              variant="row"
              announce="alert"
              message={generalErrorMessage(confirmError)}
            />
          ) : null}
          <Button
            label={copy.inviteReview.confirm}
            // Off while the suggestion waits for the landlord's answer.
            disabled={hasPendingSuggestion}
            isLoading={confirmInvite.isPending}
            onPress={handleConfirmPress}
          />
          <TextLink
            leadingText={copy.inviteReview.somethingWrong}
            label={copy.inviteReview.suggestChange}
            disabled={confirmInvite.isPending}
            onPress={() => navigation.navigate("TermsChange", { inviteId })}
          />
        </View>
      }
    >
      <View style={styles.content}>
        <ProgressSegments
          filledCount={3}
          accessibilityLabel={copy.inviteReview.progressLabel}
        />
        <View style={styles.pill}>
          <StatusPill tone="allow" label={copy.inviteReview.accountReady} />
        </View>
        <View style={styles.heading}>
          <AppText variant="flowHeading">
            {copy.inviteReview.heading(landlord.name, unit.label)}
          </AppText>
          <AppText tone="secondary">{copy.inviteReview.body}</AppText>
        </View>
        {hasPendingSuggestion ? (
          <Banner
            tone="check"
            icon="clock"
            message={copy.inviteReview.waitingForReply(landlord.name)}
          />
        ) : null}
        <Card style={styles.card}>
          <View style={styles.landlordRow}>
            <Avatar initials={initialsOf(landlord.name)} />
            <View style={styles.landlordText}>
              <AppText weight="bold">{landlord.name}</AppText>
              <AppText variant="label" weight="regular" tone="secondary">
                {landlordVerificationLabel(landlord)}
                {" · "}
                {unitAndEstate(unit.label, unit.estateName)}
              </AppText>
            </View>
          </View>
          <KeyValueRows rows={tenancyTermRows(tenancyInvite)} />
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingTop: 8, paddingBottom: 16 },
  pill: { alignSelf: "flex-start" },
  heading: { gap: 8 },
  card: { gap: 12 },
  landlordRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  landlordText: { flex: 1, gap: 2 },
  actions: { gap: 8 },
  centre: { flex: 1, justifyContent: "center", gap: 20 },
  skeleton: { gap: 12 },
});
