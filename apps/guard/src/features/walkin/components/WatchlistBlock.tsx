import { AppText, Button, Icon } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import type { WatchlistMatch } from "../../../domain/watchlist/watchlist";
import { copy } from "../../../i18n/en";

interface WatchlistBlockProps {
  match: WatchlistMatch;
  onTurnAway: () => void;
  onReport: () => void;
  onCallOffice: () => void;
  onCallResident: () => void;
  onResidentSaysLetIn: () => void;
  isBusy: boolean;
}

/**
 * The red warning block of a watchlist match on the walk-in form (GRD-153;
 * the design shows no watchlist UI, this is the minimum the PRD describes).
 * `STOP`: turn away, report or call the office; the visitor cannot be let
 * in. `WARN`: call the resident or deny; the form goes on only after
 * "Resident says let in".
 */
export function WatchlistBlock({
  match,
  onTurnAway,
  onReport,
  onCallOffice,
  onCallResident,
  onResidentSaysLetIn,
  isBusy,
}: WatchlistBlockProps) {
  const isStop = match.entry.action === "STOP";
  return (
    <View
      accessibilityRole="alert"
      style={[
        styles.block,
        {
          borderColor: guardDarkColors.danger.foreground,
          backgroundColor: guardDarkColors.danger.backgroundAlternate,
        },
      ]}
    >
      <View style={styles.heading}>
        <Icon name="warning" color={guardDarkColors.danger.foreground} />
        <AppText
          variant="section"
          style={[
            styles.flexible,
            { color: guardDarkColors.danger.foreground },
          ]}
        >
          {copy.watchlist.title}
        </AppText>
      </View>
      <AppText>{match.entry.reason}</AppText>
      {isStop ? (
        <>
          <Button
            variant="destructive"
            label={copy.watchlist.turnAway}
            isLoading={isBusy}
            onPress={onTurnAway}
          />
          <View style={styles.pair}>
            <View style={styles.flexible}>
              <Button
                variant="secondary"
                label={copy.watchlist.report}
                onPress={onReport}
              />
            </View>
            <View style={styles.flexible}>
              <Button
                variant="secondary"
                label={copy.common.callEstateOffice}
                onPress={onCallOffice}
              />
            </View>
          </View>
        </>
      ) : (
        <>
          <Button
            label={copy.watchlist.callResident}
            onPress={onCallResident}
          />
          <View style={styles.pair}>
            <View style={styles.flexible}>
              <Button
                variant="destructiveOutline"
                label={copy.watchlist.denyEntry}
                isLoading={isBusy}
                onPress={onTurnAway}
              />
            </View>
            <View style={styles.flexible}>
              <Button
                variant="secondary"
                label={copy.watchlist.residentSaysLetIn}
                onPress={onResidentSaysLetIn}
              />
            </View>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { borderWidth: 1.5, borderRadius: 18, padding: 16, gap: 12 },
  heading: { flexDirection: "row", alignItems: "center", gap: 10 },
  pair: { flexDirection: "row", gap: 10 },
  flexible: { flex: 1 },
});
