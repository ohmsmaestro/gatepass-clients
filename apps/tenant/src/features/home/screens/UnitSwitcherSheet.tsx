// Not designed (G-09) · Unit switcher sheet, opened by the unit chip on 16 · Tenant home (Main.dc.html)
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  BottomSheetPanel,
  Icon,
  ListCard,
  ListRow,
  SkeletonGroup,
  SkeletonListCard,
  useTheme,
} from "@gatepass/mobile-ui";
import { useQueryClient } from "@tanstack/react-query";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { purgeTenancy } from "../../../data/invalidate";
import { useTenancies } from "../hooks/useHome";

interface HomeChoice {
  tenancyId: string;
  unitLabel: string;
  estateName: string;
  role: "TENANT" | "HOUSEHOLD";
  isInvite: boolean;
}

/** The homes in the saved memberships: shown while the list loads or fails. */
function useSavedHomes(): HomeChoice[] {
  const memberships = useSessionStore((session) => session.memberships);
  if (memberships === null) {
    return [];
  }
  return [
    ...memberships.tenancies.map((tenancy) => ({
      tenancyId: tenancy.tenancyId,
      unitLabel: tenancy.unitLabel,
      estateName: tenancy.estateName,
      role: "TENANT" as const,
      isInvite: tenancy.status === "INVITED",
    })),
    ...memberships.householdOf
      .filter((membership) => membership.status === "ACTIVE")
      .map((membership) => ({
        tenancyId: membership.tenancyId,
        unitLabel: membership.unitLabel,
        estateName: membership.estateName,
        role: "HOUSEHOLD" as const,
        isInvite: false,
      })),
  ];
}

/**
 * The user's homes with a tick on the active one. Choosing another home
 * makes it the active one (`X-Tenancy-Id`) and drops everything cached for
 * the home that was left, so no screen can show the wrong home's data.
 */
export function UnitSwitcherSheet() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const queryClient = useQueryClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const setActiveTenancyId = useSessionStore(
    (session) => session.setActiveTenancyId,
  );
  const tenanciesQuery = useTenancies();
  const savedHomes = useSavedHomes();

  const homes: HomeChoice[] = tenanciesQuery.data
    ? tenanciesQuery.data
        .filter(
          (tenancy) =>
            tenancy.status !== "ENDED" && tenancy.status !== "CANCELLED",
        )
        .map((tenancy) => ({
          tenancyId: tenancy.tenancyId,
          unitLabel: tenancy.unitLabel,
          estateName: tenancy.estateName,
          role: tenancy.role,
          isInvite: tenancy.status === "INVITED",
        }))
    : savedHomes;

  function choose(home: HomeChoice) {
    if (home.isInvite) {
      navigation.goBack();
      navigation.navigate("InviteReview");
      return;
    }
    if (home.tenancyId !== activeTenancyId) {
      const previousTenancyId = activeTenancyId;
      setActiveTenancyId(home.tenancyId);
      if (previousTenancyId !== null) {
        purgeTenancy(queryClient, previousTenancyId);
      }
    }
    navigation.goBack();
  }

  return (
    <BottomSheetPanel
      title={copy.home.unitSwitcher.title}
      onClose={() => navigation.goBack()}
    >
      <View style={styles.content}>
        {homes.length === 0 && tenanciesQuery.isPending ? (
          <SkeletonGroup accessibilityLabel={copy.home.unitSwitcher.loadingLabel}>
            <SkeletonListCard rowCount={2} />
          </SkeletonGroup>
        ) : (
          <ListCard accessibilityLabel={copy.home.unitSwitcher.title}>
            {homes.map((home) => {
              const isActive = home.tenancyId === activeTenancyId;
              const homeLabel = copy.home.unitSwitcher.homeLabel(
                home.unitLabel,
                home.estateName,
              );
              return (
                <ListRow
                  key={home.tenancyId}
                  title={homeLabel}
                  subtitle={
                    home.isInvite
                      ? copy.home.unitSwitcher.waitingForYou
                      : home.role === "TENANT"
                        ? copy.home.unitSwitcher.owner
                        : copy.home.unitSwitcher.household
                  }
                  accessibilityLabel={
                    isActive
                      ? `${homeLabel}. ${copy.home.unitSwitcher.activeLabel}`
                      : homeLabel
                  }
                  trailing={
                    isActive ? (
                      <Icon
                        name="check"
                        size={20}
                        color={theme.colors.accent}
                      />
                    ) : undefined
                  }
                  onPress={() => choose(home)}
                />
              );
            })}
          </ListCard>
        )}
        {tenanciesQuery.isError && homes.length === 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void tenanciesQuery.refetch()}
          >
            <AppText variant="bodySmall" tone="secondary" align="center">
              {copy.home.unitSwitcher.retry}
            </AppText>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            navigation.goBack();
            navigation.navigate("JoinInvite");
          }}
          style={[
            styles.join,
            {
              minHeight: theme.sizes.touchTarget,
              borderRadius: theme.radii.button,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <Icon name="plus" size={18} color={theme.colors.accent} />
          <AppText variant="body" weight="semiBold" tone="accent">
            {copy.home.unitSwitcher.joinAnother}
          </AppText>
        </Pressable>
      </View>
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, paddingBottom: 8 },
  join: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
  },
});
