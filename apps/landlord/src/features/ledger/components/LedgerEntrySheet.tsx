import { BottomSheet, Button, KeyValueCard } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import { type LedgerEntry, entrySheetRows } from "../model/ledgerList";

interface LedgerEntrySheetProps {
  /** The row that was tapped; `null` closes the sheet. */
  entry: LedgerEntry | null;
  /** The signed-in person's full name, for "Recorded by — You". */
  viewerName: string;
  onClose: () => void;
  /** Leave out for a role that cannot answer disputes: the button is removed. */
  onDisputePress?: (disputeId: string) => void;
}

/**
 * Detail of a ledger row that has no receipt (not designed, TICKETS
 * LND-186): deposit refunds, reversals and owing rows. Built from the list
 * item; a disputed row offers "View dispute".
 */
export function LedgerEntrySheet({
  entry,
  viewerName,
  onClose,
  onDisputePress,
}: LedgerEntrySheetProps) {
  const disputeId = entry?.disputeId;
  return (
    <BottomSheet
      isOpen={entry !== null}
      onClose={onClose}
      title={copy.s128.entryTitleSheet}
    >
      {entry ? (
        <View style={styles.sheet}>
          <KeyValueCard rows={entrySheetRows(entry, viewerName)} />
          {disputeId !== undefined && onDisputePress ? (
            <Button
              label={copy.s128.viewDispute}
              variant="secondary"
              dimension="medium"
              onPress={() => onDisputePress(disputeId)}
            />
          ) : null}
        </View>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { gap: 14, paddingBottom: 8 },
});
