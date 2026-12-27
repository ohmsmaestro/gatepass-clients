import {
  AppText,
  BottomSheet,
  Icon,
  type IconName,
  ListCard,
  ListRow,
  useTheme,
} from "@gatepass/mobile-ui";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import { EmailCopyOption } from "../../../shared/exports/EmailCopyOption";

interface LedgerExportSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** A statement is being prepared: the rows wait and the sheet says so. */
  isPreparing: boolean;
  onStatementPress: (format: "PDF" | "CSV") => void;
  /** "Also email me a copy" for the statement rows. */
  wantsEmailCopy: boolean;
  onChangeWantsEmailCopy: (wantsEmailCopy: boolean) => void;
  onSettlementsPress: () => void;
}

/**
 * "Export" on 128 (not designed, TICKETS LND-184): "Statement (PDF)",
 * "Statement (CSV)" and "View settlements".
 */
export function LedgerExportSheet({
  isOpen,
  onClose,
  isPreparing,
  onStatementPress,
  wantsEmailCopy,
  onChangeWantsEmailCopy,
  onSettlementsPress,
}: LedgerExportSheetProps) {
  const theme = useTheme();
  const rows: {
    key: string;
    icon: IconName;
    title: string;
    onPress: () => void;
  }[] = [
    {
      key: "pdf",
      icon: "document",
      title: copy.exports.statementPdf,
      onPress: () => onStatementPress("PDF"),
    },
    {
      key: "csv",
      icon: "document",
      title: copy.exports.statementCsv,
      onPress: () => onStatementPress("CSV"),
    },
    {
      key: "settlements",
      icon: "bank",
      title: copy.exports.viewSettlements,
      onPress: onSettlementsPress,
    },
  ];
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={copy.exports.sheetTitle}
      isDismissible={!isPreparing}
    >
      <View style={styles.sheet}>
        <ListCard>
          {rows.map((row) => (
            <ListRow
              key={row.key}
              leading={
                <View
                  style={[
                    styles.tile,
                    {
                      borderRadius: theme.radii.tile,
                      backgroundColor: theme.colors.surfaceAlternate,
                    },
                  ]}
                >
                  <Icon
                    name={row.icon}
                    size={theme.sizes.icon - 4}
                    color={theme.colors.accent}
                  />
                </View>
              }
              title={row.title}
              trailing={
                <Icon
                  name="chevronRight"
                  size={theme.sizes.iconSmall}
                  color={theme.colors.textPlaceholder}
                />
              }
              onPress={isPreparing ? undefined : row.onPress}
            />
          ))}
        </ListCard>
        <EmailCopyOption
          isChecked={wantsEmailCopy}
          onChangeChecked={onChangeWantsEmailCopy}
          isDisabled={isPreparing}
        />
        {isPreparing ? (
          <View style={styles.preparing} accessibilityLiveRegion="polite">
            <ActivityIndicator color={theme.colors.accent} />
            <AppText variant="bodySmall" tone="secondary">
              {copy.exports.preparing}
            </AppText>
          </View>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: 14, paddingBottom: 8 },
  tile: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  preparing: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
});
