import { formatNaira } from "@gatepass/core";
import {
  Avatar,
  BottomSheet,
  EmptyState,
  Icon,
  ListCard,
  ListRow,
  initialsOf,
  useTheme,
} from "@gatepass/mobile-ui";
import { ScrollView, StyleSheet } from "react-native";
import { copy } from "../../../shared/copy/en";
import type { TenancySummary } from "../model/recordPaymentForm";

interface TenantPickerSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** Tenants with something owing. */
  tenancies: readonly TenancySummary[];
  selectedTenancyId: string | null;
  onSelect: (tenancy: TenancySummary) => void;
}

/**
 * "Who paid you?" (not designed, TICKETS LND-188): tenants with an open
 * balance as "name · unit" and "Owes ₦…". Choosing a row closes the sheet.
 */
export function TenantPickerSheet({
  isOpen,
  onClose,
  tenancies,
  selectedTenancyId,
  onSelect,
}: TenantPickerSheetProps) {
  const theme = useTheme();
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={copy.s130.tenantSheetTitle}
    >
      {tenancies.length === 0 ? (
        <EmptyState variant="inline" title={copy.s130.noTenantsOwing} />
      ) : (
        <ScrollView contentContainerStyle={styles.sheet}>
          <ListCard>
            {tenancies.map((tenancy) => (
              <ListRow
                key={tenancy.tenancyId}
                leading={
                  <Avatar
                    initials={initialsOf(tenancy.tenantName)}
                    dimension="compact"
                  />
                }
                title={copy.s130.tenantAndUnit(
                  tenancy.tenantName,
                  tenancy.unitLabel,
                )}
                subtitle={copy.s130.owes(formatNaira(tenancy.owingKobo))}
                trailing={
                  tenancy.tenancyId === selectedTenancyId ? (
                    <Icon
                      name="check"
                      size={theme.sizes.icon - 4}
                      color={theme.colors.accent}
                    />
                  ) : undefined
                }
                onPress={() => {
                  onSelect(tenancy);
                  onClose();
                }}
              />
            ))}
          </ListCard>
        </ScrollView>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingBottom: 8 },
});
