import {
  AppText,
  Icon,
  ListCard,
  ToggleRow,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import {
  CARETAKER_PERMISSIONS,
  type CaretakerPermission,
  withToggled,
} from "../model/caretakers";

interface CaretakerPermissionsCardProps {
  permissions: readonly CaretakerPermission[];
  onChangePermissions: (permissions: CaretakerPermission[]) => void;
  isDisabled?: boolean;
}

const LOCKED_ROW_OPACITY = 0.5;

/**
 * "What they can do" (138 and the manage sheet): the three permission
 * switches and the locked, dimmed row "Withdraw or change payout" / "Only
 * you, always", which no one can switch.
 */
export function CaretakerPermissionsCard({
  permissions,
  onChangePermissions,
  isDisabled = false,
}: CaretakerPermissionsCardProps) {
  const theme = useTheme();
  const rowPadding = { paddingHorizontal: theme.spacing.cardPadding };
  return (
    <ListCard accessibilityLabel={copy.s138.permissionsHeading}>
      {CARETAKER_PERMISSIONS.map((permission) => (
        <View key={permission} style={[styles.row, rowPadding]}>
          <ToggleRow
            title={copy.s138.permissionRows[permission].title}
            detail={copy.s138.permissionRows[permission].detail}
            isOn={permissions.includes(permission)}
            isDisabled={isDisabled}
            onChangeOn={(isOn) =>
              onChangePermissions(withToggled(permissions, permission, isOn))
            }
          />
        </View>
      ))}
      <View
        key="locked"
        accessible
        accessibilityLabel={`${copy.s138.lockedTitle}. ${copy.s138.lockedDetail}`}
        style={[
          styles.row,
          styles.lockedRow,
          rowPadding,
          { minHeight: theme.sizes.touchTarget },
        ]}
      >
        <View style={styles.text}>
          <AppText variant="body" weight="semiBold">
            {copy.s138.lockedTitle}
          </AppText>
          <AppText variant="meta" tone="secondary">
            {copy.s138.lockedDetail}
          </AppText>
        </View>
        <Icon
          name="lock"
          size={theme.sizes.iconSmall}
          color={theme.colors.textSecondary}
        />
      </View>
    </ListCard>
  );
}

const styles = StyleSheet.create({
  row: { paddingVertical: 6, justifyContent: "center" },
  lockedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    opacity: LOCKED_ROW_OPACITY,
  },
  text: { flex: 1, gap: 2 },
});
