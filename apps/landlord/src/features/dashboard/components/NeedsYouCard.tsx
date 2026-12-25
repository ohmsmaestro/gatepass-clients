import {
  Icon,
  ListCard,
  ListRow,
  StatusPill,
  useTheme,
} from "@gatepass/mobile-ui";
import { statusColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import { type NeedsYouItem, needsYouPresentation } from "../model/needsYou";

interface NeedsYouCardProps {
  /** Only items of a known kind. */
  items: readonly NeedsYouItem[];
  onItemPress: (item: NeedsYouItem) => void;
}

/** The "Needs you" list of 111: icon tile, title, sub-line and a chip per task. */
export function NeedsYouCard({ items, onItemPress }: NeedsYouCardProps) {
  const theme = useTheme();
  return (
    <ListCard accessibilityLabel={copy.s111.needsYou}>
      {items.map((item) => {
        const presentation = needsYouPresentation(item);
        if (presentation === null) {
          return null;
        }
        const toneColors = statusColors[presentation.tone];
        return (
          <ListRow
            key={`${item.type}-${item.id}`}
            leading={
              <View
                style={[
                  styles.tile,
                  {
                    borderRadius: theme.radii.tile,
                    backgroundColor: toneColors.background,
                  },
                ]}
              >
                <Icon
                  name={presentation.icon}
                  size={theme.sizes.icon - 4}
                  color={toneColors.text}
                />
              </View>
            }
            title={item.title}
            subtitle={item.subtitle}
            accessibilityLabel={`${item.title}, ${item.subtitle}, ${item.chip}`}
            onPress={() => onItemPress(item)}
            trailing={<StatusPill tone={presentation.tone} label={item.chip} />}
          />
        );
      })}
    </ListCard>
  );
}

const styles = StyleSheet.create({
  tile: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});
