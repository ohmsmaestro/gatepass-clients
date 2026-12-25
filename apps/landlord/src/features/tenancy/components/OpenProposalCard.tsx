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
  /** The answer being sent, or `null`. */
  pendingAnswer: ProposalAnswer | null;
  /** Shown above the buttons when an answer failed. */
  errorMessage: string | null;
  onWithdrawPress: () => void;
  onAcceptPress: () => void;
  onDeclinePress: () => void;
  onSuggestAgainPress: () => void;
}

/**
 * "Proposed terms" (not designed, TICKETS LND-169): the terms in force
 * beside the proposed ones, the note, and the answers: "Withdraw" for the
 * landlord's own proposal; "Accept", "Suggest again" and "Decline" for the
 * tenant's counter-proposal.
 */
export function ProposedTermsSheet({
  isOpen,
  onClose,
  proposal,
  kind,
  tenantFirstName,
  pendingAnswer,
  errorMessage,
  onWithdrawPress,
  onAcceptPress,
  onDeclinePress,
  onSuggestAgainPress,
}: ProposedTermsSheetProps) {
  const theme = useTheme();
  const isBusy = pendingAnswer !== null;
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
            heading={copy.s118.columnCurrent}
            terms={proposal.current}
            comparedWith={proposal.current}
          />
          <View
            style={[styles.divider, { backgroundColor: theme.colors.hairline }]}
          />
          <TermsColumn
            heading={
              kind === "waiting"
                ? copy.s118.columnYouProposed
                : copy.s118.columnTenantSuggests(tenantFirstName)
            }
            terms={proposal.proposed}
            comparedWith={proposal.current}
          />
        </View>
        {proposal.note ? (
          <View style={styles.note}>
            <AppText variant="label" weight="bold" tone="secondary">
              {kind === "waiting"
                ? copy.s118.yourNote
                : copy.s118.tenantNote(tenantFirstName)}
            </AppText>
            <AppText variant="bodySmall">{proposal.note}</AppText>
          </View>
        ) : null}
        <AppText variant="meta" tone="secondary">
          {copy.s118.replyBy(formatDate(proposal.replyBy))}
        </AppText>
        {errorMessage ? (
          <Banner tone="deny" announce="alert" message={errorMessage} />
        ) : null}
        {kind === "waiting" ? (
          <Button
            label={copy.s118.withdraw}
            variant="destructiveOutline"
            isLoading={pendingAnswer === "withdraw"}
            disabled={isBusy}
            onPress={onWithdrawPress}
          />
        ) : (
          <>
            <Button
              label={copy.s118.acceptTerms(tenantFirstName)}
              isLoading={pendingAnswer === "accept"}
              disabled={isBusy}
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
              disabled={isBusy}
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
