// Not designed (G-11) · Meter switcher sheet, opened by the meter card on 46 · Buy power (Power.dc.html)
import { formatMeterNumber } from "@gatepass/core";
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
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useMeters } from "../hooks/useMeters";
import { discoName } from "../model/power";

/**
 * The saved meters of the home with a tick on the one Buy power is using.
 * Choosing a meter returns to Buy power with it; the last row adds a meter.
 */
export function MeterSwitcherSheet() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"MeterSwitcherSheet">();
  const metersQuery = useMeters();
  const meters = metersQuery.data ?? [];
  const selectedMeterId = route.params?.selectedMeterId ?? meters[0]?.id;

  return (
    <BottomSheetPanel
      title={copy.power.meterSwitcher.title}
      onClose={() => navigation.goBack()}
    >
      <View style={styles.content}>
        {metersQuery.isPending ? (
          <SkeletonGroup
            accessibilityLabel={copy.power.meterSwitcher.loadingLabel}
          >
            <SkeletonListCard rowCount={2} />
          </SkeletonGroup>
        ) : meters.length > 0 ? (
          <ListCard accessibilityLabel={copy.power.meterSwitcher.title}>
            {meters.map((meter) => {
              const isSelected = meter.id === selectedMeterId;
              const meterNumberText = formatMeterNumber(meter.meterNumber);
              const meterTitle = meter.nickname
                ? copy.power.meterSwitcher.nicknamedMeter(
                    meter.nickname,
                    meterNumberText,
                  )
                : meterNumberText;
              return (
                <ListRow
                  key={meter.id}
                  title={meterTitle}
                  subtitle={copy.power.meterSwitcher.meterDetail(
                    copy.power.meterTypes[meter.type],
                    discoName(meter.disco),
                  )}
                  accessibilityLabel={
                    isSelected
                      ? `${meterTitle}. ${copy.power.meterSwitcher.selectedLabel}`
                      : meterTitle
                  }
                  trailing={
                    isSelected ? (
                      <Icon
                        name="check"
                        size={20}
                        color={theme.colors.accent}
                      />
                    ) : undefined
                  }
                  onPress={() =>
                    navigation.popTo("Power", { meterId: meter.id })
                  }
                />
              );
            })}
          </ListCard>
        ) : null}
        {metersQuery.isError && meters.length === 0 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void metersQuery.refetch()}
          >
            <AppText variant="bodySmall" tone="secondary" align="center">
              {copy.power.meterSwitcher.retry}
            </AppText>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            navigation.goBack();
            navigation.navigate("AddMeter");
          }}
          style={[
            styles.addMeter,
            {
              minHeight: theme.sizes.touchTarget,
              borderRadius: theme.radii.button,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <AppText variant="body" weight="semiBold" tone="accent">
            {copy.power.meterSwitcher.addMeter}
          </AppText>
        </Pressable>
      </View>
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, paddingBottom: 8 },
  addMeter: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
});
