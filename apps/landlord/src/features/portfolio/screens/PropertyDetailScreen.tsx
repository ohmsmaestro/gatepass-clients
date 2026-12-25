// 115 · Property (PropertyDetail.dc.html)
import type { Schema } from "@gatepass/api-client";
import { formatNaira, formatNairaCompact, percentOf } from "@gatepass/core";
import {
  AppText,
  Avatar,
  Banner,
  Button,
  Card,
  EmptyState,
  Footnote,
  HeaderBar,
  HeroCard,
  Icon,
  IconButton,
  ListCard,
  ListRow,
  type QuickAction,
  QuickActionGrid,
  SectionHeading,
  SegmentedProgressBar,
  SkeletonGroup,
  SkeletonHero,
  SkeletonListCard,
  StatTriplet,
  StatusPill,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { onDarkColors } from "@gatepass/tokens";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import {
  useLandlordNavigation,
  useLandlordRoute,
} from "../../../navigation/types";
import { useCan } from "../../../shared/access/can";
import { copy } from "../../../shared/copy/en";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import { useTenantInvites } from "../../tenancy";
import { HeroAmount } from "../components/HeroAmount";
import { TabScreenFrame } from "../components/TabScreenFrame";
import { UnitCodeTile } from "../components/UnitCodeTile";
import { UnitRentRow } from "../components/UnitRentRow";
import { useCollectionCycle } from "../hooks/useCollectionCycle";
import { usePropertyDetail } from "../hooks/useProperties";
import {
  collectionSegments,
  formatCycleLabel,
  rentStatusPresentation,
} from "../model/rentStatus";

type PropertyUnit = Schema<"LandlordPropertyUnit">;

function initialsOf(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

/**
 * One property: what was collected this cycle, occupancy, the property's
 * actions, its units with their rent status, the caretaker and the
 * reminder note. A caretaker sees no pencil and none of the "Add unit",
 * "Reminders" or "Caretaker" tiles; without "sees the ledger" the money is
 * left out and units show their names only.
 */
export function PropertyDetailScreen() {
  const theme = useTheme();
  const navigation = useLandlordNavigation();
  const route = useLandlordRoute<"PropertyDetail">();
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openProperties);
  const showToast = useToast();
  const propertyId = route.params?.propertyId ?? null;
  const notice = route.params?.notice;
  const canManageProperty = useCan("property.manage");
  const canSeeMoney = useCan("money.view");
  const canInvite = useCan("tenant.invite");
  const canManageReminders = useCan("reminders.manage");
  const canManageTeam = useCan("team.manage");

  const propertyQuery = usePropertyDetail(propertyId);
  const invitesQuery = useTenantInvites();
  const cycleKey = useCollectionCycle({ isEnabled: canSeeMoney });
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);

  // The edit form of 113 returns here with a confirmation to show once.
  useEffect(() => {
    if (notice === "propertyUpdated") {
      showToast(copy.s115.propertyUpdated);
      navigation.setParams({ notice: undefined });
    }
  }, [notice, showToast, navigation]);

  const refresh = () => {
    setIsPullRefreshing(true);
    void Promise.all([propertyQuery.refetch(), invitesQuery.refetch()]).finally(
      () => setIsPullRefreshing(false),
    );
  };

  const property = propertyQuery.data;
  const header = (
    <HeaderBar
      title={property?.name}
      backAccessibilityLabel={copy.common.back}
      onBackPress={goBack}
      rightSlot={
        canManageProperty && property ? (
          <IconButton
            icon="pencil"
            accessibilityLabel={copy.s115.editProperty}
            onPress={() => destinations.openAddProperty(property.id)}
          />
        ) : undefined
      }
    />
  );

  if (!property) {
    return (
      <TabScreenFrame header={header}>
        {propertyQuery.isPending && propertyId !== null ? (
          <SkeletonGroup accessibilityLabel={copy.s115.loading}>
            <SkeletonHero />
            <SkeletonListCard rowCount={5} />
          </SkeletonGroup>
        ) : (
          <LoadFailedState
            error={propertyQuery.error}
            onRetryPress={refresh}
            isRetrying={propertyQuery.isFetching}
          />
        )}
      </TabScreenFrame>
    );
  }

  const units = property.units;
  const unitCount = units.length;
  const occupiedCount = units.filter(
    (unit) => unit.occupancy === "OCCUPIED",
  ).length;
  const vacantCount = unitCount - occupiedCount;
  const isMoneyShown =
    canSeeMoney &&
    property.collectedKobo !== undefined &&
    property.expectedKobo !== undefined;
  const collectedKobo = property.collectedKobo ?? 0;
  const expectedKobo = property.expectedKobo ?? 0;
  const collectedPercent = percentOf(collectedKobo, expectedKobo);
  const cycleLabel = cycleKey ? formatCycleLabel(cycleKey) : null;
  const unitIdsWithWaitingInvite = new Set(
    (invitesQuery.data ?? [])
      .filter((invite) => invite.status === "WAITING")
      .map((invite) => invite.unitId),
  );

  const actions: QuickAction[] = [];
  if (canManageProperty) {
    actions.push({
      key: "addUnit",
      label: copy.s115.addUnit,
      icon: "plus",
      tint: "green",
      onPress: () => destinations.openAddUnit({ propertyId: property.id }),
    });
  }
  actions.push({
    key: "invites",
    label: copy.s115.invites,
    icon: "people",
    tint: "purple",
    onPress: () => destinations.openTenantInvites(),
  });
  if (canManageReminders) {
    actions.push({
      key: "reminders",
      label: copy.s115.reminders,
      icon: "bell",
      tint: "amber",
      onPress: destinations.openReminders,
    });
  }
  if (canManageTeam) {
    actions.push({
      key: "caretaker",
      label: copy.s115.caretaker,
      icon: "person",
      tint: "navy",
      onPress: destinations.openCaretakers,
    });
  }

  const renderUnitRow = (unit: PropertyUnit) => {
    const bedrooms = copy.labels.bedrooms(unit.bedrooms);
    const chevron = (
      <Icon
        name="chevronRight"
        size={theme.sizes.iconSmall}
        color={theme.colors.textPlaceholder}
      />
    );
    if (unit.occupancy === "OCCUPIED") {
      const openUnit = () => destinations.openUnitDetail(unit.unitId);
      if (
        canSeeMoney &&
        unit.status !== undefined &&
        unit.amountKobo !== undefined
      ) {
        return (
          <UnitRentRow
            key={unit.unitId}
            code={unit.code}
            unitName={unit.displayName}
            detail={
              unit.tenantName
                ? copy.s115.tenantAndBedrooms(unit.tenantName, bedrooms)
                : bedrooms
            }
            rent={rentStatusPresentation(
              {
                status: unit.status,
                dueOn: unit.dueOn,
                paidKobo: unit.paidKobo ?? 0,
                amountKobo: unit.amountKobo,
                paidUntil: unit.paidUntil,
              },
              "date",
            )}
            onPress={openUnit}
          />
        );
      }
      // Without "sees the ledger": the unit's name, and no rent.
      return (
        <ListRow
          key={unit.unitId}
          leading={<UnitCodeTile code={unit.code} tone="plain" />}
          title={unit.displayName}
          subtitle={
            unit.tenantName
              ? copy.s115.tenantAndBedrooms(unit.tenantName, bedrooms)
              : copy.s115.occupiedUnit(bedrooms)
          }
          onPress={openUnit}
          trailing={chevron}
        />
      );
    }

    const vacantDetail =
      canSeeMoney && unit.rentKobo !== undefined && unit.rentFrequency
        ? copy.s115.vacantUnit(
            bedrooms,
            copy.s115.rentPer[unit.rentFrequency](
              formatNairaCompact(unit.rentKobo),
            ),
          )
        : copy.s115.vacantUnitNoRent(bedrooms);
    const tile = <UnitCodeTile code={unit.code} tone="vacant" />;
    if (unitIdsWithWaitingInvite.has(unit.unitId)) {
      return (
        <ListRow
          key={unit.unitId}
          leading={tile}
          title={unit.displayName}
          subtitle={vacantDetail}
          accessibilityLabel={`${unit.displayName}, ${vacantDetail}, ${copy.s115.invitePending}`}
          onPress={() => destinations.openTenantInvites("WAITING")}
          trailing={
            <StatusPill tone="neutral" label={copy.s115.invitePending} />
          }
        />
      );
    }
    if (!unit.hasTerms) {
      return (
        <ListRow
          key={unit.unitId}
          leading={tile}
          title={unit.displayName}
          subtitle={
            canManageProperty ? copy.s115.addRentAndDetails : vacantDetail
          }
          onPress={
            canManageProperty
              ? () =>
                  destinations.openAddUnit({
                    unitId: unit.unitId,
                    propertyId: property.id,
                  })
              : () => destinations.openUnitDetail(unit.unitId)
          }
          trailing={chevron}
        />
      );
    }
    if (canInvite) {
      const inviteToUnit = () => destinations.openInviteTenant(unit.unitId);
      return (
        <ListRow
          key={unit.unitId}
          leading={tile}
          title={unit.displayName}
          subtitle={vacantDetail}
          accessibilityLabel={`${unit.displayName}, ${vacantDetail}. ${copy.s115.inviteToUnit(unit.displayName)}`}
          onPress={inviteToUnit}
          trailing={
            <Button
              label={copy.s115.invite}
              accessibilityLabel={copy.s115.inviteToUnit(unit.displayName)}
              dimension="compact"
              isBlock={false}
              onPress={inviteToUnit}
            />
          }
        />
      );
    }
    return (
      <ListRow
        key={unit.unitId}
        leading={tile}
        title={unit.displayName}
        subtitle={vacantDetail}
        onPress={() => destinations.openUnitDetail(unit.unitId)}
        trailing={chevron}
      />
    );
  };

  const caretaker =
    property.caretaker && property.caretaker.status !== "REMOVED"
      ? property.caretaker
      : null;

  return (
    <TabScreenFrame
      header={header}
      onRefresh={refresh}
      isRefreshing={isPullRefreshing}
    >
      <StaleDataBanner
        error={propertyQuery.error}
        dataUpdatedAt={propertyQuery.dataUpdatedAt}
        onRetryPress={refresh}
      />
      {property.ownershipStatus === "REJECTED" ? (
        canManageProperty ? (
          <Pressable
            accessibilityRole="link"
            onPress={() => destinations.openAddProperty(property.id)}
          >
            <Banner
              tone="deny"
              icon="warning"
              message={copy.s115.ownershipRejected}
            />
          </Pressable>
        ) : null
      ) : property.ownershipStatus === "PENDING" ? (
        <View style={styles.chipRow}>
          <StatusPill tone="check" label={copy.s115.ownershipBeingChecked} />
        </View>
      ) : null}
      <HeroCard accessibilityLabel={copy.s115.overview(property.name)}>
        <View style={styles.location}>
          <Icon
            name="mapPin"
            size={theme.sizes.iconSmall - 2}
            color={onDarkColors.textMuted}
          />
          <AppText
            variant="label"
            tone="secondary"
            numberOfLines={2}
            style={styles.locationText}
          >
            {copy.s115.location(
              property.street,
              property.areaLga,
              copy.labels.propertyType[property.type],
            )}
          </AppText>
        </View>
        {isMoneyShown ? (
          <>
            <AppText variant="label" weight="medium" tone="secondary">
              {cycleLabel
                ? copy.s115.collectedCycle(cycleLabel)
                : copy.s115.collected}
            </AppText>
            <HeroAmount amountKobo={collectedKobo} percent={collectedPercent} />
            <AppText variant="label" tone="secondary">
              {copy.s115.ofRentRoll(formatNaira(expectedKobo))}
            </AppText>
            <SegmentedProgressBar
              accessibilityLabel={copy.s115.percentCollected(collectedPercent)}
              segments={collectionSegments(
                collectedKobo,
                expectedKobo,
                units.flatMap((unit) =>
                  unit.status === undefined
                    ? []
                    : [{ status: unit.status, paidKobo: unit.paidKobo ?? 0 }],
                ),
              )}
            />
          </>
        ) : null}
        <StatTriplet
          stats={[
            { value: String(unitCount), label: copy.s115.units },
            { value: String(occupiedCount), label: copy.s115.occupied },
            {
              value: String(vacantCount),
              label: copy.s115.vacant,
              isHighlighted: vacantCount > 0,
            },
          ]}
        />
      </HeroCard>
      <QuickActionGrid
        accessibilityLabel={copy.s115.propertyActions}
        actions={actions}
      />
      <View style={styles.section}>
        <SectionHeading
          title={copy.s115.units}
          rightSlot={
            unitCount > 0 ? (
              <AppText variant="label" tone="secondary">
                {copy.s115.letCount(occupiedCount, unitCount)}
              </AppText>
            ) : undefined
          }
        />
        {unitCount > 0 ? (
          <ListCard accessibilityLabel={copy.s115.units}>
            {units.map(renderUnitRow)}
          </ListCard>
        ) : (
          <Card isPadded={false}>
            <EmptyState
              icon="building"
              title={copy.s115.noUnitsTitle}
              action={
                canManageProperty
                  ? {
                      label: copy.s115.addUnit,
                      onPress: () =>
                        destinations.openAddUnit({ propertyId: property.id }),
                    }
                  : undefined
              }
            />
          </Card>
        )}
      </View>
      {canManageTeam ? (
        <ListCard>
          {caretaker ? (
            <ListRow
              leading={
                <Avatar
                  initials={initialsOf(caretaker.firstName, caretaker.lastName)}
                  tone="tint"
                  dimension="compact"
                />
              }
              title={
                caretaker.status === "PENDING"
                  ? copy.s115.caretakerPending(caretaker.firstName)
                  : copy.s115.caretakerSummary(
                      caretaker.firstName,
                      caretaker.permissions
                        .map(
                          (permission) =>
                            copy.labels.caretakerPermission[permission],
                        )
                        .join(", "),
                    )
              }
              subtitle={copy.s115.caretaker}
              onPress={destinations.openCaretakers}
              trailing={
                <Icon
                  name="chevronRight"
                  size={theme.sizes.iconSmall}
                  color={theme.colors.textPlaceholder}
                />
              }
            />
          ) : (
            <ListRow
              leading={
                <View
                  style={[
                    styles.addCaretakerTile,
                    {
                      borderRadius: theme.radii.pill,
                      backgroundColor: theme.colors.surfaceAlternate,
                    },
                  ]}
                >
                  <Icon
                    name="plus"
                    size={theme.sizes.iconSmall}
                    color={theme.colors.accent}
                  />
                </View>
              }
              title={copy.s115.addCaretaker}
              titleTone="accent"
              onPress={destinations.openCaretakers}
            />
          )}
        </ListCard>
      ) : null}
      <Footnote icon="bell">
        {copy.s115.remindersFootnote}
        {canManageReminders ? (
          <>
            {" "}
            <AppText
              variant="meta"
              weight="bold"
              tone="accent"
              accessibilityRole="link"
              onPress={destinations.openReminders}
              suppressHighlighting
            >
              {copy.s115.seeSchedule}
            </AppText>
          </>
        ) : null}
      </Footnote>
    </TabScreenFrame>
  );
}

const styles = StyleSheet.create({
  chipRow: { flexDirection: "row" },
  location: { flexDirection: "row", alignItems: "center", gap: 6 },
  locationText: { flex: 1 },
  section: { gap: 12 },
  addCaretakerTile: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});
