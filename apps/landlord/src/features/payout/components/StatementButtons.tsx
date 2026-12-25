import { Button, Icon, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import type { StatementFormat } from "../hooks/useStatementDownload";

interface StatementButtonsProps {
  /** The format being prepared, or `null` when no export is running. */
  preparingFormat: StatementFormat | null;
  isDisabled: boolean;
  onFormatPress: (format: StatementFormat) => void;
}

const FORMATS: readonly { format: StatementFormat; label: string }[] = [
  { format: "PDF", label: copy.exports.pdf },
  { format: "CSV", label: copy.exports.csv },
];

/** "PDF" and "CSV" side by side under "Statements" on 133. */
export function StatementButtons({
  preparingFormat,
  isDisabled,
  onFormatPress,
}: StatementButtonsProps) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      {FORMATS.map(({ format, label }) => (
        <Button
          key={format}
          label={label}
          accessibilityLabel={copy.s133.statementLabel(label)}
          variant="secondary"
          dimension="medium"
          leadingIcon={
            <Icon
              name="document"
              size={theme.sizes.iconSmall}
              color={theme.colors.accent}
            />
          }
          isLoading={preparingFormat === format}
          disabled={isDisabled || preparingFormat !== null}
          onPress={() => onFormatPress(format)}
          style={styles.button}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12 },
  button: { flex: 1 },
});
