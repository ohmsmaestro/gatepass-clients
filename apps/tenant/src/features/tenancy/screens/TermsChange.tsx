// 32 · New terms proposed (TermsChange.dc.html)
import type { Schema } from "@gatepass/api-client";
import { formatDate, formatDayAndMonth, formatNaira } from "@gatepass/core";
import {
  AppText,
  Avatar,
  Banner,
  Button,
  Card,
  Footnote,
  HeaderBar,
  MoneyField,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonKeyValueCard,
  TextArea,
  initialsOf,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import type { CreateProposalRequest } from "../api/tenancyApi";
import { ComparisonTable } from "../components/ComparisonTable";
import { useInviteTerms } from "../hooks/useInviteTerms";
import { useTenancy } from "../hooks/useTenancy";
import {
  useAcceptProposal,
  useCreateProposal,
  useProposal,
} from "../hooks/useTenancyTerms";
import {
  COUNTER_MESSAGE_MAXIMUM_LENGTH,
  checkCounterRent,
  comparisonRows,
} from "../model/tenancyView";

type Terms = Schema<"TenantTerms">;

/** Codes that say the proposal can no longer be answered. */
const CLOSED_PROPOSAL_CODES: ReadonlySet<string> = new Set([
  "PROPOSAL_NOT_OPEN",
  "PROPOSAL_EXPIRED",
]);

/**
 * The landlord's proposed terms beside the terms in force, with "Accept"
 * and "Negotiate" (a counter-offer on the rent). There is no decline: a
 * proposal left alone lapses and the current terms continue.
 *
 * Opened from 13 with an `inviteId` it is "Suggest a change": the invite's
 * terms in one column, the counter card open and no "Accept".
 */
export function TermsChange() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"TermsChange">();
  const inviteId = route.params?.inviteId;
  const isInviteMode = inviteId !== undefined;
  const isOnline = useIsOnline();
  const termsCopy = copy.tenancy.termsChange;

  const tenancyQuery = useTenancy({ isEnabled: !isInviteMode });
  const tenancy = tenancyQuery.data;
  // Without a `proposalId` the open proposal of the tenancy is the one meant.
  const proposalId = isInviteMode
    ? undefined
    : (route.params?.proposalId ?? tenancy?.openProposal?.id);
  const proposalQuery = useProposal(proposalId);
  const proposal = proposalQuery.data;
  const inviteQuery = useInviteTerms(inviteId);
  const tenancyInvite = inviteQuery.data;

  const acceptProposal = useAcceptProposal();
  const createProposal = useCreateProposal();
  const [isCounterOpen, setCounterOpen] = useState(isInviteMode);
  const [counterRent, setCounterRent] = useState("");
  const [counterMessage, setCounterMessage] = useState("");
  const [counterRentError, setCounterRentError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [hasClosed, setClosed] = useState(false);

  const offeredTerms: Terms | undefined = isInviteMode
    ? tenancyInvite?.terms
    : proposal?.proposed;
  const landlordName = isInviteMode
    ? (tenancyInvite?.landlord.name ?? "")
    : (tenancy?.landlord.name ?? "");
  const isBusy = acceptProposal.isPending || createProposal.isPending;

  function handleFailure(thrownValue: unknown) {
    const appError = toAppError(thrownValue);
    if (CLOSED_PROPOSAL_CODES.has(appError.code)) {
      setClosed(true);
      setCounterOpen(false);
      setSubmitError(null);
      return;
    }
    setSubmitError(generalErrorMessage(appError));
  }

  function accept() {
    if (proposal === undefined) {
      return;
    }
    setSubmitError(null);
    acceptProposal.mutate(proposal.id, {
      onSuccess(answer) {
        const acceptedTerms = answer.tenancy.terms;
        navigation.replace("TermsAccepted", {
          variant: "accepted",
          rentKobo: acceptedTerms.rentKobo,
          frequency: acceptedTerms.frequency,
          effectiveFrom:
            answer.proposal.proposed.effectiveFrom ??
            answer.proposal.proposed.periodStart,
          landlordName: answer.tenancy.landlord.name,
        });
      },
      onError: handleFailure,
    });
  }

  function sendCounter() {
    if (offeredTerms === undefined) {
      return;
    }
    const rentCheck = checkCounterRent(counterRent, offeredTerms.rentKobo);
    if (!rentCheck.isValid) {
      setCounterRentError(
        rentCheck.issue === "required"
          ? termsCopy.rentRequired
          : isInviteMode
            ? termsCopy.rentSameAsInvite
            : termsCopy.rentSameAsProposal,
      );
      return;
    }
    setCounterRentError(null);
    setSubmitError(null);
    const request: CreateProposalRequest = {
      rentKobo: rentCheck.rentKobo,
      note: counterMessage.trim(),
      ...(proposal ? { parentProposalId: proposal.id } : {}),
    };
    createProposal.mutate(
      { request, tenancyId: isInviteMode ? tenancyInvite?.tenancyId : undefined },
      {
        onSuccess() {
          if (isInviteMode) {
            // 13 shows "Waiting for … to reply to your suggestion".
            navigation.popTo("InviteReview", {
              inviteId,
              hasPendingSuggestion: true,
            });
            return;
          }
          navigation.replace("TermsAccepted", {
            variant: "counterSent",
            rentKobo: rentCheck.rentKobo,
            frequency: offeredTerms.frequency,
            landlordName,
          });
        },
        onError: handleFailure,
      },
    );
  }

  const header = (
    <HeaderBar
      title={isInviteMode ? termsCopy.inviteTitle : termsCopy.title}
      onBackPress={() => navigation.goBack()}
    />
  );

  const loadError = isInviteMode
    ? inviteQuery.error
    : (proposalQuery.error ?? (proposalId === undefined ? tenancyQuery.error : null));
  const hasNoProposal =
    !isInviteMode && proposalId === undefined && tenancy !== undefined;

  if (offeredTerms === undefined) {
    return (
      <Screen contentStyle={styles.content}>
        {header}
        {hasNoProposal ? (
          <Banner tone="neutral" icon="info" message={termsCopy.notFound} />
        ) : loadError ? (
          <LoadFailedState
            title={termsCopy.errorTitle}
            error={loadError}
            isRetrying={
              inviteQuery.isFetching ||
              proposalQuery.isFetching ||
              tenancyQuery.isFetching
            }
            onRetryPress={() => {
              if (isInviteMode) {
                void inviteQuery.refetch();
              } else if (proposalId === undefined) {
                void tenancyQuery.refetch();
              } else {
                void proposalQuery.refetch();
              }
            }}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={termsCopy.loadingLabel}>
            <View style={styles.content}>
              <SkeletonBlock height={56} />
              <SkeletonKeyValueCard rowCount={6} />
              <SkeletonBlock height={72} />
            </View>
          </SkeletonGroup>
        )}
      </Screen>
    );
  }

  const closedMessage =
    hasClosed || proposal?.status === "EXPIRED"
      ? termsCopy.expired
      : proposal && proposal.status !== "OPEN"
        ? termsCopy.notOpen[proposal.status]
        : null;
  const canAnswer = closedMessage === null;
  const note = proposal?.note.trim() ?? "";
  const isLandlordProposal = proposal?.proposedBy !== "TENANT";

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        canAnswer && !isInviteMode && !isCounterOpen ? (
          <View style={styles.footer}>
            {submitError ? (
              <Banner tone="deny" announce="alert" message={submitError} />
            ) : null}
            {!isOnline ? (
              <AppText variant="meta" tone="secondary" align="center">
                {termsCopy.needsInternet}
              </AppText>
            ) : null}
            <View style={styles.footerButtons}>
              <View style={styles.footerButton}>
                <Button
                  label={termsCopy.negotiate}
                  variant="secondary"
                  disabled={isBusy}
                  onPress={() => setCounterOpen(true)}
                />
              </View>
              <View style={styles.footerButton}>
                <Button
                  label={termsCopy.accept}
                  isLoading={acceptProposal.isPending}
                  disabled={!isOnline}
                  onPress={accept}
                />
              </View>
            </View>
          </View>
        ) : undefined
      }
    >
      {header}
      {closedMessage ? (
        <Banner tone="check" icon="clock" message={closedMessage} />
      ) : null}
      <View style={styles.proposer}>
        <Avatar initials={initialsOf(landlordName)} />
        <View style={styles.proposerWords}>
          <AppText variant="body" weight="bold">
            {isInviteMode
              ? termsCopy.inviteTermsLine(landlordName)
              : isLandlordProposal
                ? termsCopy.proposedChanges(landlordName)
                : termsCopy.youProposedChanges}
          </AppText>
          {proposal ? (
            <AppText variant="meta" tone="secondary">
              {termsCopy.replyBy(formatDayAndMonth(proposal.replyBy))}
            </AppText>
          ) : (
            <AppText variant="meta" tone="secondary">
              {formatDate(offeredTerms.periodStart)}
            </AppText>
          )}
        </View>
      </View>
      <ComparisonTable
        rows={comparisonRows(offeredTerms, proposal?.current)}
        columns={
          isInviteMode
            ? { term: termsCopy.termColumn, proposed: termsCopy.inviteColumn }
            : {
                term: termsCopy.termColumn,
                now: termsCopy.nowColumn,
                proposed: termsCopy.proposedColumn,
              }
        }
      />
      {note ? (
        <Card>
          <AppText variant="bodySmall">
            <AppText variant="bodySmall" weight="bold">
              {isLandlordProposal
                ? termsCopy.noteFrom(landlordName)
                : termsCopy.counterMessageLabel}
            </AppText>{" "}
            {note}
          </AppText>
        </Card>
      ) : null}
      {canAnswer && isCounterOpen ? (
        <Card style={styles.counter}>
          <AppText variant="section">{termsCopy.counterHeading}</AppText>
          <MoneyField
            label={termsCopy.counterRentLabelByFrequency[offeredTerms.frequency]}
            value={counterRent}
            onChangeValue={(enteredRent) => {
              setCounterRent(enteredRent);
              setCounterRentError(null);
            }}
            placeholder={formatNaira(offeredTerms.rentKobo).slice(1)}
            error={counterRentError ?? undefined}
            editable={!createProposal.isPending}
          />
          <TextArea
            label={termsCopy.counterMessageLabel}
            value={counterMessage}
            onChangeText={setCounterMessage}
            maximumLength={COUNTER_MESSAGE_MAXIMUM_LENGTH}
            editable={!createProposal.isPending}
          />
          {submitError ? (
            <Banner tone="deny" announce="alert" message={submitError} />
          ) : null}
          <Button
            label={
              isInviteMode ? termsCopy.sendSuggestion : termsCopy.sendCounterOffer
            }
            isLoading={createProposal.isPending}
            disabled={!isOnline}
            onPress={sendCounter}
          />
          {!isOnline ? (
            <AppText variant="meta" tone="secondary" align="center">
              {termsCopy.needsInternet}
            </AppText>
          ) : null}
        </Card>
      ) : null}
      <Footnote>{termsCopy.footnote}</Footnote>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  proposer: { flexDirection: "row", alignItems: "center", gap: 12 },
  proposerWords: { flex: 1, gap: 2 },
  counter: { gap: 14 },
  footer: { gap: 10 },
  footerButtons: { flexDirection: "row", gap: 10 },
  footerButton: { flex: 1 },
});
