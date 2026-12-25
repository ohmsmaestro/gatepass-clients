import type { Schema } from "@gatepass/api-client";
import { formatDate, formatNaira } from "@gatepass/core";
import {
  AppText,
  Banner,
  BottomSheet,
  Button,
  Icon,
  useTheme,
} from "@gatepass/mobile-ui";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import { OfflineWriteNotice } from "../../../shared/states/OfflineWriteNotice";

type Proposal = Schema<"LandlordProposal">;
type ProposalTerms = Schema<"LandlordProposalTerms">;

interface OpenProposalBannerProps {
  proposal: Proposal;
  kind: "waiting" | "countered";
  tenantFirstName: string;
  onPress: () => void;
}

/**
 * The line on 118 while new terms are open: "New terms sent · reply by
 * 30 Dec 2026", or "{First name} suggested different terms". Opens the
 * "Proposed terms" sheet.
 */
export function OpenProposalBanner({
  proposal,
  kind,
  tenantFirstName,
  onPress,
}: OpenProposalBannerProps) {
  const theme = useTheme();
  const replyByDate = formatDate(proposal.replyBy);
  const title =
    kind === "waiting"
      ? copy.s118.proposalWaiting(replyByDate)
      : copy.s118.proposalCountered(tenantFirstName);
  const detail =
    kind === "waiting"
      ? copy.s118.proposalWaitingDetail(tenantFirstName)
      : copy.s118.proposalCounteredDetail(replyByDate);
  const tone = kind === "waiting" ? "allow" : "check";
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.banner,
        {
          borderRadius: theme.radii.field,
          backgroundColor: theme.colors.status[tone].background,
          borderColor: theme.colors.status[tone].border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      <Icon
        name={kind === "waiting" ? "clock" : "repeat"}
        size={theme.sizes.icon - 4}
        color={theme.colors.status[tone].text}
      />
      <View style={styles.bannerText}>
        <AppText variant="bodySmall" weight="bold">
          {title}
        </AppText>
        <AppText variant="meta" tone="label">
          {detail}
        </AppText>
      </View>
      <Icon
        name="chevronRight"
        size={theme.sizes.iconSmall}
        color={theme.colors.textPlaceholder}
      />
    </Pressable>
  );
}

interface TermsColumnProps {
  heading: string;
  terms: ProposalTerms;
  /** The other column: values that differ from it are drawn bold. */
  comparedWith: ProposalTerms;
}

function TermsColumn({ heading, terms, comparedWith }: TermsColumnProps) {
  const lines: { label: string; value: string; isChanged: boolean }[] = [
    {
      label: copy.s118.termRent,
      value: formatNaira(terms.rentKobo),
      isChanged: terms.rentKobo !== comparedWith.rentKobo,
    },
    {
      label: copy.s118.termFrequency,
      value: copy.labels.rentFrequency[terms.frequency],
      isChanged: terms.frequency !== comparedWith.frequency,
    },
    {
      label: copy.s118.termPeriod,
      value: copy.s118.period(
        formatDate(terms.periodStart),
        formatDate(terms.periodEnd),
      ),
      isChanged:
        terms.periodStart !== comparedWith.periodStart ||
        terms.periodEnd !== comparedWith.periodEnd,
    },
    {
      label: copy.s118.termServiceCharge,
      value: formatNaira(terms.serviceChargeKobo),
      isChanged: terms.serviceChargeKobo !== comparedWith.serviceChargeKobo,
    },
    {
      label: copy.s118.termDeposit,
      value: formatNaira(terms.depositKobo),
      isChanged: terms.depositKobo !== comparedWith.depositKobo,
    },
  ];
  return (
    <View style={styles.column} accessibilityLabel={heading}>
      <AppText variant="label" weight="bold" tone="secondary">
        {heading}
      </AppText>
      {lines.map((line) => (
        <View
          key={line.label}
          accessible
          accessibilityLabel={`${line.label}: ${line.value}`}
          style={styles.term}
        >
          <AppText variant="meta" tone="secondary">
            {line.label}
          </AppText>
          <AppText
            variant="bodySmall"
            weight={line.isChanged ? "bold" : "medium"}
          >
            {line.value}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** What the sheet is busy doing, so the right button spins. */
export type ProposalAnswer = "accept" | "decline" | "withdraw";

interface ProposedTermsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  proposal: Proposal;
  kind: "waiting" | "countered";
  tenantFirstName: string;
  /**
   * The proposal this one answers, when this run of the app has seen it;
   * `null` for a first proposal, or when it is not known here.
   */
  parentProposal: Proposal | null;
  /** The phone is offline: the answers are off. */
  isOffline: boolean;
  /** The answer being sent, or `null`. */
  pendingAnswer: ProposalAnswer | null;
  /** Shown above the buttons when an answer failed. */
  errorMessage: string | null;
  onWithdrawPress: () => void;
  onAcceptPress: () => void;
  onDeclinePress: () => void;
  onSuggestAgainPress: () => void;
}

interface ProposalSide {
  heading: string;
  terms: ProposalTerms;
  /** Label and text of this side's note; `null` when it has none. */
  note: { label: string; text: string } | null;
}

/**
 * The two columns of the sheet. A counter-proposal is shown beside the
 * proposal it answers ("You proposed" / "{First name} suggests"); a first
 * proposal beside the terms in force. The contract sends the proposal
 * answered only as an id, so when this phone has not seen it the terms in
 * force stand in, labelled "Now".
 */
function proposalSides(
  proposal: Proposal,
  kind: "waiting" | "countered",
  parentProposal: Proposal | null,
  tenantFirstName: string,
): { earlier: ProposalSide; latest: ProposalSide } {
  const isTenantProposal = kind === "countered";
  const noteOf = (
    sideProposal: Proposal,
    isTenantSide: boolean,
  ): ProposalSide["note"] =>
    sideProposal.note
      ? {
          label: isTenantSide
            ? copy.s118.tenantNote(tenantFirstName)
            : copy.s118.yourNote,
          text: sideProposal.note,
        }
      : null;
  const latest: ProposalSide = {
    heading: isTenantProposal
      ? copy.s118.columnTenantSuggests(tenantFirstName)
      : copy.s118.columnYouProposed,
    terms: proposal.proposed,
    note: noteOf(proposal, isTenantProposal),
  };
  const isParentKnown =
    parentProposal !== null && parentProposal.id === proposal.parentProposalId;
  const earlier: ProposalSide = isParentKnown
    ? {
        // The other side made the proposal this one answers.
        heading: isTenantProposal
          ? copy.s118.columnYouProposed
          : copy.s118.columnTenantSuggested(tenantFirstName),
        terms: parentProposal.proposed,
        note: noteOf(parentProposal, !isTenantProposal),
      }
    : { heading: copy.s118.columnCurrent, terms: proposal.current, note: null };
  return { earlier, latest };
}

/**
 * "Proposed terms" (not designed, TICKETS LND-169): both sides' proposals
 * in two columns with each side's note, or the terms in force beside a
 * first proposal, and the answers: "Withdraw" for the landlord's own
 * proposal; "Accept", "Suggest again" and "Decline" for the tenant's
 * counter-proposal.
 */
export function ProposedTermsSheet({
  isOpen,
  onClose,
  proposal,
  kind,
  tenantFirstName,
  parentProposal,
  isOffline,
  pendingAnswer,
  errorMessage,
  onWithdrawPress,
  onAcceptPress,
  onDeclinePress,
  onSuggestAgainPress,
}: ProposedTermsSheetProps) {
  const theme = useTheme();
  const isBusy = pendingAnswer !== null;
  const { earlier, latest } = proposalSides(
    proposal,
    kind,
    parentProposal,
    tenantFirstName,
  );
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={copy.s118.proposedTerms}
      isDismissible={!isBusy}
    >
      <ScrollView contentContainerStyle={styles.sheet}>
        <View style={styles.columns}>
          <TermsColumn
            heading={earlier.heading}
            terms={earlier.terms}
            comparedWith={earlier.terms}
          />
          <View
            style={[styles.divider, { backgroundColor: theme.colors.hairline }]}
          />
          <TermsColumn
            heading={latest.heading}
            terms={latest.terms}
            comparedWith={earlier.terms}
          />
        </View>
        {[earlier.note, latest.note].map((sideNote) =>
          sideNote === null ? null : (
            <View key={sideNote.label} style={styles.note}>
              <AppText variant="label" weight="bold" tone="secondary">
                {sideNote.label}
              </AppText>
              <AppText variant="bodySmall">{sideNote.text}</AppText>
            </View>
          ),
        )}
        <AppText variant="meta" tone="secondary">
          {copy.s118.replyBy(formatDate(proposal.replyBy))}
        </AppText>
        {errorMessage ? (
          <Banner tone="deny" announce="alert" message={errorMessage} />
        ) : null}
        <OfflineWriteNotice />
        {kind === "waiting" ? (
          <Button
            label={copy.s118.withdraw}
            variant="destructiveOutline"
            isLoading={pendingAnswer === "withdraw"}
            disabled={isBusy || isOffline}
            onPress={onWithdrawPress}
          />
        ) : (
          <>
            <Button
              label={copy.s118.acceptTerms(tenantFirstName)}
              isLoading={pendingAnswer === "accept"}
              disabled={isBusy || isOffline}
              onPress={onAcceptPress}
            />
            <Button
              label={copy.s118.suggestAgain}
              variant="secondary"
              dimension="medium"
              disabled={isBusy}
              onPress={onSuggestAgainPress}
            />
            <Button
              label={copy.s118.decline}
              variant="destructiveOutline"
              dimension="medium"
              isLoading={pendingAnswer === "decline"}
              disabled={isBusy || isOffline}
              onPress={onDeclinePress}
            />
          </>
        )}
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderWidth: 1,
  },
  bannerText: { flex: 1, gap: 2 },
  sheet: { gap: 14, paddingBottom: 8 },
  columns: { flexDirection: "row", gap: 14 },
  column: { flex: 1, gap: 10 },
  divider: { width: 1 },
  term: { gap: 1 },
  note: { gap: 4 },
});
