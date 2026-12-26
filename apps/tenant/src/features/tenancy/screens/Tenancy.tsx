// 31 · Tenancy card (Tenancy.dc.html)
import { firstNameOf, formatDate } from "@gatepass/core";
import {
  AppText,
  Banner,
  BottomSheet,
  Button,
  ErrorState,
  Icon,
  KeyValueCard,
  LargeTitleHeader,
  ListCard,
  ListRow,
  Screen,
  SegmentedControl,
  SkeletonGroup,
  SkeletonHero,
  SkeletonKeyValueCard,
  StatusPill,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useEffect, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { analytics } from "../../../lib/analytics";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { StaleDataBanner } from "../../../components/StaleDataBanner";
import { copy } from "../../../copy/en";
import { useCan, useTenantContext } from "../../../lib/access";
import { useIsOnline } from "../../../lib/connectivity";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import {
  openInstalledApp,
  sendWhatsAppMessage,
} from "../../../lib/externalLinks";
import type { Tenancy as TenancyRecord } from "../api/tenancyApi";
import { ChangeHistoryTimeline } from "../components/ChangeHistoryTimeline";
import { TenancyRentHero } from "../components/TenancyRentHero";
import { useTenancy } from "../hooks/useTenancy";
import { useSignAgreement } from "../hooks/useTenancyTerms";
import {
  agreementOf,
  agreementPill,
  historyRows,
  tenancyDetailRows,
} from "../model/tenancyView";

type Section = "details" | "history";

/** The tab bar covers the bottom inset. */
const TAB_SCREEN_EDGES = ["top", "left", "right"] as const;

/**
 * The tenant's view of the tenancy: the terms in force, the landlord, the
 * agreement and every change to the terms. Drawn in the Me tab with the
 * tab bar. Only the tenant sees it; a household member gets the
 * no-access words.
 */
export function Tenancy() {
  const theme = useTheme();
  const tenantContext = useTenantContext();
  const canManageTenancy = useCan("tenancy.manage");
  const tenancyQuery = useTenancy({ isEnabled: canManageTenancy });
  const tenancy = tenancyQuery.data;
  const [isPullRefreshing, setPullRefreshing] = useState(false);

  function refresh() {
    setPullRefreshing(true);
    void tenancyQuery.refetch().finally(() => setPullRefreshing(false));
  }

  const pill = tenancy ? agreementPill(tenancy.agreementStatus) : undefined;
  const header = (
    <LargeTitleHeader
      title={copy.tenancy.card.title}
      subtitle={copy.tenancy.card.subtitle(
        tenancy?.unit.label ?? tenantContext?.unitLabel ?? "",
        tenantContext?.estateName ?? "",
        tenancy?.unit.type ?? "",
      )}
      rightSlot={
        pill ? <StatusPill tone={pill.tone} label={pill.label} /> : undefined
      }
    />
  );

  if (!canManageTenancy) {
    return (
      <Screen edges={TAB_SCREEN_EDGES} contentStyle={styles.content}>
        {header}
        <ErrorState
          title={copy.tenancy.card.ownerOnlyTitle(
            tenantContext?.unitLabel ?? "",
          )}
        />
      </Screen>
    );
  }

  if (tenancy === undefined) {
    return (
      <Screen edges={TAB_SCREEN_EDGES} contentStyle={styles.content}>
        {header}
        {tenancyQuery.isError ? (
          <LoadFailedState
            title={copy.tenancy.card.errorTitle}
            error={tenancyQuery.error}
            onRetryPress={() => void tenancyQuery.refetch()}
            isRetrying={tenancyQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={copy.tenancy.card.loadingLabel}>
            <View style={styles.content}>
              <SkeletonHero height={236} />
              <SkeletonKeyValueCard rowCount={5} />
            </View>
          </SkeletonGroup>
        )}
      </Screen>
    );
  }

  return (
    <Screen edges={TAB_SCREEN_EDGES} margin="none" isScrollable={false}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          styles.scrollContent,
          { paddingHorizontal: theme.spacing.screenMargin },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={refresh}
            tintColor={theme.colors.accent}
          />
        }
      >
        {header}
        <StaleDataBanner
          error={tenancyQuery.error}
          dataUpdatedAt={tenancyQuery.dataUpdatedAt}
          onRetryPress={() => void tenancyQuery.refetch()}
        />
        <TenancyBody tenancy={tenancy} />
      </ScrollView>
    </Screen>
  );
}

function TenancyBody({ tenancy }: { tenancy: TenancyRecord }) {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const tenantContext = useTenantContext();
  const signAgreement = useSignAgreement();
  const [section, setSection] = useState<Section>("details");
  useEffect(() => {
    analytics.track("tenancy_viewed", { tab: section });
  }, [section]);
  const [isContactSheetOpen, setContactSheetOpen] = useState(false);
  const [signError, setSignError] = useState<string | null>(null);

  const cardCopy = copy.tenancy.card;
  const agreement = agreementOf(tenancy);
  const needsSignature =
    agreement !== undefined &&
    agreement.signedByTenantAt === null &&
    tenancy.agreementStatus === "AWAITING_TENANT";
  const { openProposal, landlord } = tenancy;
  const landlordPhone = landlord.phone ? landlord.phone : undefined;
  const endsOn =
    tenancy.status === "ENDING"
      ? (tenancy.end?.moveOutOn ?? tenancy.period.endsOn)
      : undefined;

  function messageLandlord() {
    // Without the landlord's number the icon opens support, as the design does.
    if (landlordPhone === undefined) {
      navigation.navigate("SupportChat");
      return;
    }
    setContactSheetOpen(true);
  }

  function contact(open: () => Promise<boolean>) {
    setContactSheetOpen(false);
    void open().then((wasOpened) => {
      if (!wasOpened) {
        showToast(cardCopy.contactFailed);
      }
    });
  }

  function sign() {
    if (agreement === undefined) {
      return;
    }
    setSignError(null);
    signAgreement.mutate(agreement.id, {
      onSuccess() {
        showToast(cardCopy.signed);
      },
      onError(thrownValue) {
        setSignError(generalErrorMessage(toAppError(thrownValue)));
      },
    });
  }

  return (
    <>
      {endsOn ? (
        <Banner
          tone="check"
          icon="clock"
          message={cardCopy.endingBanner(formatDate(endsOn))}
        />
      ) : null}
      {openProposal ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={cardCopy.reviewLabel(
            openProposal.summary || cardCopy.proposalTitleFallback,
          )}
          onPress={() =>
            navigation.navigate("TermsChange", { proposalId: openProposal.id })
          }
          style={({ pressed }) => [
            styles.proposal,
            {
              borderRadius: theme.radii.card,
              borderColor: theme.colors.status.check.border,
              backgroundColor: theme.colors.status.check.background,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Icon
            name="document"
            size={22}
            color={theme.colors.status.check.solid}
          />
          <View style={styles.proposalWords}>
            <AppText variant="bodySmall" weight="bold">
              {openProposal.summary || cardCopy.proposalTitleFallback}
            </AppText>
            <AppText variant="meta" tone="secondary">
              {cardCopy.proposalReplyBy(formatDate(openProposal.replyBy))}
            </AppText>
          </View>
          <AppText variant="bodySmall" weight="bold" tone="accent">
            {cardCopy.review}
          </AppText>
        </Pressable>
      ) : null}
      <SegmentedControl
        accessibilityLabel={cardCopy.sectionsLabel}
        options={[
          { value: "details", label: cardCopy.details },
          { value: "history", label: cardCopy.changeHistory },
        ]}
        value={section}
        onChangeValue={setSection}
      />
      {section === "details" ? (
        <>
          <TenancyRentHero
            tenancy={tenancy}
            onMessageLandlordPress={messageLandlord}
          />
          <KeyValueCard rows={tenancyDetailRows(tenancy)} />
          {needsSignature ? (
            <View style={styles.sign}>
              <AppText variant="bodySmall" tone="secondary">
                {cardCopy.signAgreementNote}
              </AppText>
              {signError ? (
                <Banner tone="deny" announce="alert" message={signError} />
              ) : null}
              <Button
                label={cardCopy.signAgreement}
                isLoading={signAgreement.isPending}
                disabled={!isOnline}
                onPress={sign}
              />
              {!isOnline ? (
                <AppText variant="meta" tone="secondary">
                  {cardCopy.needsInternet}
                </AppText>
              ) : null}
            </View>
          ) : null}
          <View style={styles.actions}>
            {agreement ? (
              <View style={styles.action}>
                <Button
                  label={cardCopy.agreement}
                  variant="secondary"
                  leadingIcon={
                    <Icon
                      name="document"
                      size={18}
                      color={theme.colors.textPrimary}
                    />
                  }
                  onPress={() =>
                    navigation.navigate("AgreementViewer", {
                      fileId: agreement.fileId,
                    })
                  }
                />
              </View>
            ) : null}
            <View style={styles.action}>
              <Button
                label={cardCopy.rentLedger}
                leadingIcon={
                  <Icon
                    name="lineChart"
                    size={18}
                    color={theme.colors.actionText}
                  />
                }
                onPress={() =>
                  navigation.navigate("MainTabs", {
                    screen: "Payments",
                    params: { kind: "RENT" },
                  })
                }
              />
            </View>
          </View>
        </>
      ) : (
        <ChangeHistoryTimeline rows={historyRows(tenancy)} />
      )}
      <BottomSheet
        isOpen={isContactSheetOpen}
        onClose={() => setContactSheetOpen(false)}
        title={cardCopy.messageLandlord}
      >
        <View style={styles.sheet}>
          <ListCard accessibilityLabel={cardCopy.messageLandlord}>
            <ListRow
              leading={
                <Icon name="message" size={20} color={theme.colors.accent} />
              }
              title={cardCopy.whatsAppLandlord(landlord.name)}
              onPress={() =>
                contact(() =>
                  sendWhatsAppMessage(
                    cardCopy.whatsAppGreeting(
                      firstNameOf(landlord.name),
                      tenancy.unit.label || tenantContext?.unitLabel || "",
                    ),
                    landlordPhone,
                  ),
                )
              }
            />
            <ListRow
              leading={
                <Icon name="call" size={20} color={theme.colors.accent} />
              }
              title={cardCopy.callLandlord(landlord.name)}
              onPress={() =>
                contact(() => openInstalledApp(`tel:${landlordPhone ?? ""}`))
              }
            />
            <ListRow
              leading={
                <Icon name="chat" size={20} color={theme.colors.accent} />
              }
              title={cardCopy.chatWithSupport}
              onPress={() => {
                setContactSheetOpen(false);
                navigation.navigate("SupportChat");
              }}
            />
          </ListCard>
        </View>
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  scrollContent: { paddingTop: 16, paddingBottom: 32 },
  proposal: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderWidth: 1.5,
  },
  proposalWords: { flex: 1, gap: 2 },
  sign: { gap: 10 },
  actions: { flexDirection: "row", gap: 10 },
  action: { flex: 1 },
  sheet: { paddingBottom: 8 },
});
