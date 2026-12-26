// 112 · Properties (Properties.dc.html)
import { formatNairaCompact, percentOf } from "@gatepass/core";
import {
  AppText,
  Button,
  Card,
  EmptyState,
  Icon,
  LargeTitleHeader,
  ProgressLine,
  SearchField,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonListCard,
  StatTriplet,
  useTheme,
} from "@gatepass/mobile-ui";
import { lineColors } from "@gatepass/tokens";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useLandlordDestinations } from "../../../navigation/destinations";
import { useCan } from "../../../shared/access/can";
import { copy } from "../../../shared/copy/en";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import { PropertyCard } from "../components/PropertyCard";
import { TabScreenFrame } from "../components/TabScreenFrame";
import { useProperties } from "../hooks/useProperties";
import { usePropertySearch } from "../hooks/usePropertySearch";

/**
 * Units tab: the landlord's properties with occupancy, rent roll and
 * arrears, a search and a prompt to fill vacant units. A caretaker sees
 * only their properties, without money unless they see the ledger, and
 * cannot add a property.
 */
export function PropertiesScreen() {
  const theme = useTheme();
  const destinations = useLandlordDestinations();
  const canManageProperties = useCan("property.manage");
  const canSeeMoney = useCan("money.view");
  const canInvite = useCan("tenant.invite");
  const propertiesQuery = useProperties();
  const [searchText, setSearchText] = useState("");
  const { matchedPropertyIds, isSearchPending } = usePropertySearch(searchText);
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);

  const refresh = () => {
    setIsPullRefreshing(true);
    void propertiesQuery.refetch().finally(() => setIsPullRefreshing(false));
  };

  const properties = propertiesQuery.data;
  const propertyCount = properties?.length ?? 0;
  const unitCount = (properties ?? []).reduce(
    (total, property) => total + (property.unitCount ?? 0),
    0,
  );
  const occupiedCount = (properties ?? []).reduce(
    (total, property) => total + (property.occupiedCount ?? 0),
    0,
  );
  const vacantCount = Math.max(0, unitCount - occupiedCount);
  const hasRentRoll = (properties ?? []).some(
    (property) => property.rentRollKobo !== undefined,
  );
  // "Rent per year" is the yearly rent of the let units, not what falls
  // due in the cycle (`expectedKobo`).
  const rentRollKobo = (properties ?? []).reduce(
    (totalKobo, property) => totalKobo + (property.rentRollKobo ?? 0),
    0,
  );

  // Names and addresses are matched on the phone at once; the platform adds
  // the properties matched by a unit or a tenant when its answer arrives.
  const trimmedSearchText = searchText.trim();
  const loweredSearchText = trimmedSearchText.toLowerCase();
  const visibleProperties = (properties ?? []).filter(
    (property) =>
      loweredSearchText.length === 0 ||
      [property.name, property.street, property.areaLga].some((searchedText) =>
        searchedText.toLowerCase().includes(loweredSearchText),
      ) ||
      (matchedPropertyIds?.has(property.id) ?? false),
  );

  const addButton = canManageProperties ? (
    <Button
      label={copy.s112.add}
      accessibilityLabel={copy.s112.addProperty}
      dimension="small"
      shape="pill"
      isBlock={false}
      leadingIcon={
        <Icon
          name="plus"
          size={theme.sizes.iconSmall}
          color={theme.colors.actionText}
        />
      }
      onPress={() => destinations.openAddProperty()}
    />
  ) : undefined;

  return (
    <TabScreenFrame onRefresh={refresh} isRefreshing={isPullRefreshing}>
      <LargeTitleHeader
        title={copy.s112.title}
        subtitle={
          properties ? copy.s112.summary(propertyCount, unitCount) : undefined
        }
        rightSlot={addButton}
      />
      {properties ? (
        <StaleDataBanner
          error={propertiesQuery.error}
          dataUpdatedAt={propertiesQuery.dataUpdatedAt}
          onRetryPress={refresh}
        />
      ) : null}
      {properties === undefined ? (
        propertiesQuery.isPending ? (
          <SkeletonGroup accessibilityLabel={copy.s112.loading}>
            <SkeletonBlock height={150} shape="card" />
            <SkeletonBlock height={48} shape="card" />
            <SkeletonListCard rowCount={2} />
            <SkeletonListCard rowCount={2} />
          </SkeletonGroup>
        ) : (
          <LoadFailedState
            error={propertiesQuery.error}
            onRetryPress={refresh}
            isRetrying={propertiesQuery.isFetching}
          />
        )
      ) : propertyCount === 0 ? (
        <EmptyState
          icon="building"
          title={copy.s112.emptyTitle}
          body={
            canManageProperties
              ? copy.s112.emptyBody
              : copy.s112.emptyCaretakerBody
          }
          action={
            canManageProperties
              ? {
                  label: `+ ${copy.s112.add}`,
                  onPress: () => destinations.openAddProperty(),
                }
              : undefined
          }
        />
      ) : (
        <>
          <Card>
            <View
              accessibilityLabel={copy.s112.portfolio}
              style={styles.portfolio}
            >
              <View style={styles.portfolioHeading}>
                <AppText variant="bodySmall" weight="semiBold" tone="label">
                  {copy.s112.portfolioOccupancy}
                </AppText>
                <AppText
                  style={{
                    fontFamily: theme.fonts.numeric.bold,
                    fontSize: theme.fontSizes.statistic,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {copy.s112.percent(percentOf(occupiedCount, unitCount))}
                </AppText>
              </View>
              <ProgressLine
                dimension="regular"
                percent={percentOf(occupiedCount, unitCount)}
                tone="accent"
                accessibilityLabel={copy.s112.unitsOccupied(
                  occupiedCount,
                  unitCount,
                )}
              />
              <StatTriplet
                stats={[
                  { value: String(occupiedCount), label: copy.s112.occupied },
                  { value: String(vacantCount), label: copy.s112.vacant },
                  ...(canSeeMoney && hasRentRoll
                    ? [
                        {
                          value: formatNairaCompact(rentRollKobo),
                          label: copy.s112.rentPerYear,
                        },
                      ]
                    : []),
                ]}
              />
            </View>
          </Card>
          <SearchField
            accessibilityLabel={copy.s112.searchPlaceholder}
            placeholder={copy.s112.searchPlaceholder}
            value={searchText}
            onChangeText={setSearchText}
          />
          {visibleProperties.map((property) => (
            <PropertyCard
              key={property.id}
              property={property}
              isMoneyShown={canSeeMoney}
              onPress={() =>
                destinations.openPropertyDetail({ propertyId: property.id })
              }
            />
          ))}
          {visibleProperties.length === 0 ? (
            isSearchPending ? (
              <SkeletonGroup accessibilityLabel={copy.states.loading}>
                <SkeletonListCard rowCount={2} />
              </SkeletonGroup>
            ) : (
              <EmptyState
                variant="inline"
                title={copy.s112.noMatch(trimmedSearchText)}
              />
            )
          ) : null}
          {canInvite && vacantCount > 0 && loweredSearchText.length === 0 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${copy.s112.fillVacantUnits(vacantCount)}. ${copy.s112.fillVacantUnitsDetail}`}
              onPress={() => destinations.openInviteTenant()}
              style={({ pressed }) => [
                styles.prompt,
                {
                  borderRadius: theme.radii.card,
                  borderColor: lineColors.dashed,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <View style={styles.promptText}>
                <AppText variant="body" weight="bold">
                  {copy.s112.fillVacantUnits(vacantCount)}
                </AppText>
                <AppText variant="meta" tone="secondary">
                  {copy.s112.fillVacantUnitsDetail}
                </AppText>
              </View>
              <Icon
                name="chevronRight"
                size={theme.sizes.iconSmall}
                color={theme.colors.textPlaceholder}
              />
            </Pressable>
          ) : null}
        </>
      )}
    </TabScreenFrame>
  );
}

const styles = StyleSheet.create({
  portfolio: { gap: 14 },
  portfolioHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  prompt: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderWidth: 1.5,
    borderStyle: "dashed",
  },
  promptText: { flex: 1, gap: 2 },
});
