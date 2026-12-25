import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { Button } from "./Button";
import { Card } from "./Card";
import { Screen } from "./Screen";
import { StatusPill } from "./StatusPill";

export interface DesignPlaceholderExit {
  label: string;
  /** Route the exit leads to; `null` for in-place or out-of-app exits. */
  target: string | null;
  note?: string;
}

interface DesignPlaceholderScreenProps {
  routeName: string;
  navigatorName: string;
  /** Artboard citations, e.g. `16 · Tenant home (Main.dc.html)`. */
  designLabels: readonly string[];
  /** Shown when the route has no artboard. */
  notDesignedNote?: string;
  kindLabel?: string;
  parameters?: string;
  exits: readonly DesignPlaceholderExit[];
  onExitPress: (exit: DesignPlaceholderExit) => void;
  onBackPress?: () => void;
}

/**
 * Stand-in for a screen that is not built yet. It names the artboard the
 * route will implement and offers one button per exit of the navigation
 * map, so a whole flow can be clicked through before any screen exists.
 */
export function DesignPlaceholderScreen({
  routeName,
  navigatorName,
  designLabels,
  notDesignedNote,
  kindLabel,
  parameters,
  exits,
  onExitPress,
  onBackPress,
}: DesignPlaceholderScreenProps) {
  const theme = useTheme();
  const hasArtboard = designLabels.length > 0;

  return (
    <Screen>
      <View style={styles.content}>
        <View style={styles.pillRow}>
          <StatusPill
            tone={hasArtboard ? "allow" : "check"}
            label={hasArtboard ? "Design placeholder" : "Not designed"}
          />
          {kindLabel ? <StatusPill tone="neutral" label={kindLabel} /> : null}
        </View>

        {hasArtboard ? (
          designLabels.map((designLabel) => (
            <Text
              key={designLabel}
              accessibilityRole="header"
              style={{
                color: theme.colors.textPrimary,
                fontFamily: theme.fonts.interface.bold,
                fontSize: theme.fontSizes.statistic,
                letterSpacing: theme.letterSpacing.heading,
              }}
            >
              {designLabel}
            </Text>
          ))
        ) : (
          <Text
            accessibilityRole="header"
            style={{
              color: theme.colors.textPrimary,
              fontFamily: theme.fonts.interface.bold,
              fontSize: theme.fontSizes.statistic,
            }}
          >
            {routeName}
          </Text>
        )}

        <Card>
          <PlaceholderFact label="Route" value={routeName} />
          <PlaceholderFact label="Navigator" value={navigatorName} />
          {parameters ? (
            <PlaceholderFact label="Parameters" value={parameters} />
          ) : null}
          {notDesignedNote ? (
            <PlaceholderFact label="Minimum state" value={notDesignedNote} />
          ) : null}
        </Card>

        <Text
          style={{
            color: theme.colors.textSecondary,
            fontFamily: theme.fonts.interface.semiBold,
            fontSize: theme.fontSizes.label,
          }}
        >
          {exits.length > 0 ? "Exits" : "No exits listed in the navigation map"}
        </Text>

        {exits.map((exit, exitPosition) => (
          <View key={`${exit.label}-${exit.target}-${exitPosition}`}>
            <Button
              variant={exit.target ? "secondary" : "link"}
              dimension="medium"
              disabled={exit.target === null}
              label={
                exit.target ? `${exit.label} → ${exit.target}` : exit.label
              }
              onPress={() => onExitPress(exit)}
            />
            {exit.note ? (
              <Text
                style={{
                  color: theme.colors.textSecondary,
                  fontFamily: theme.fonts.interface.regular,
                  fontSize: theme.fontSizes.meta,
                  marginTop: 4,
                  textAlign: "center",
                }}
              >
                {exit.note}
              </Text>
            ) : null}
          </View>
        ))}

        {onBackPress ? (
          <Button variant="link" label="Back" onPress={onBackPress} />
        ) : null}
      </View>
    </Screen>
  );
}

function PlaceholderFact({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.fact}>
      <Text
        style={{
          color: theme.colors.textSecondary,
          fontFamily: theme.fonts.interface.regular,
          fontSize: theme.fontSizes.label,
        }}
      >
        {label}
      </Text>
      <Text
        style={[
          styles.factValue,
          {
            color: theme.colors.textPrimary,
            fontFamily: theme.fonts.interface.semiBold,
            fontSize: theme.fontSizes.label,
          },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12 },
  pillRow: { flexDirection: "row", gap: 8 },
  fact: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 16,
    paddingVertical: 6,
  },
  factValue: { flex: 1, textAlign: "right" },
});
