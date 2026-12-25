import {
  SkeletonBlock,
  SkeletonGroup,
  SkeletonHero,
  SkeletonListCard,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";

/** First load of Home: blocks shaped like the rent card, tiles, strip and list. */
export function HomeSkeleton() {
  return (
    <SkeletonGroup accessibilityLabel={copy.home.states.loadingLabel}>
      <View style={styles.blocks}>
        <SkeletonHero height={236} />
        <View style={styles.tiles}>
          {[0, 1, 2, 3].map((tilePosition) => (
            <View key={tilePosition} style={styles.tile}>
              <SkeletonBlock height={60} shape="card" />
            </View>
          ))}
        </View>
        <SkeletonBlock height={92} shape="card" />
        <SkeletonListCard rowCount={3} />
      </View>
    </SkeletonGroup>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: 24 },
  tiles: { flexDirection: "row", gap: 12 },
  tile: { flex: 1 },
});
