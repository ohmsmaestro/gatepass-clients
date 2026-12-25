import {
  AppText,
  Icon,
  ListCard,
  ListRow,
  useTheme,
} from "@gatepass/mobile-ui";
import { statusColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";

export interface SetupStep {
  key: "identity" | "payoutAccount" | "firstProperty";
  title: string;
  detail?: string;
  isDone: boolean;
  onPress: () => void;
}

interface SetupChecklistProps {
  steps: readonly SetupStep[];
}

/**
 * The set-up checklist that stands in for the collections card until the
 * landlord is verified, has a payout account and a first property (not
 * designed; TICKETS LND-145). Done steps show a tick and are not pressable.
 */
export function SetupChecklist({ steps }: SetupChecklistProps) {
  const theme = useTheme();
  return (
    <View style={styles.checklist}>
      <AppText variant="section">{copy.s111.setup.title}</AppText>
      <ListCard accessibilityLabel={copy.s111.setup.title}>
        {steps.map((step) => (
          <ListRow
            key={step.key}
            leading={
              <View
                style={[
                  styles.mark,
                  {
                    borderRadius: theme.radii.pill,
                    backgroundColor: step.isDone
                      ? statusColors.allow.background
                      : "transparent",
                    borderColor: step.isDone
                      ? statusColors.allow.background
                      : theme.colors.border,
                  },
                ]}
              >
                {step.isDone ? (
                  <Icon
                    name="check"
                    size={theme.sizes.iconSmall}
                    color={statusColors.allow.text}
                  />
                ) : null}
              </View>
            }
            title={step.title}
            titleTone={step.isDone ? "secondary" : "primary"}
            subtitle={step.isDone ? undefined : step.detail}
            accessibilityLabel={
              step.isDone ? copy.s111.setup.stepDone(step.title) : undefined
            }
            onPress={step.isDone ? undefined : step.onPress}
            trailing={
              step.isDone ? undefined : (
                <Icon
                  name="chevronRight"
                  size={theme.sizes.iconSmall}
                  color={theme.colors.textPlaceholder}
                />
              )
            }
          />
        ))}
      </ListCard>
    </View>
  );
}

const styles = StyleSheet.create({
  checklist: { gap: 12 },
  mark: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
});
