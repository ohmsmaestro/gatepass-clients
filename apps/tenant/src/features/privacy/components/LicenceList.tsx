import { AppText, useTheme } from "@gatepass/mobile-ui";
import { FlatList, StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import { LICENCED_PACKAGES, type LicencedPackage } from "../model/licences";

function LicenceRow({ licencedPackage }: { licencedPackage: LicencedPackage }) {
  const theme = useTheme();
  return (
    <View
      accessible
      style={[styles.row, { borderBottomColor: theme.colors.hairline }]}
    >
      <AppText variant="bodySmall" weight="semiBold">
        {licencedPackage.name}
      </AppText>
      <AppText variant="meta" tone="secondary">
        {copy.privacy.legal.licenceLine(
          licencedPackage.version,
          licencedPackage.licence,
        )}
      </AppText>
    </View>
  );
}

/**
 * The open-source licence list of the "Licences" document (TEN-209): the
 * packages in this build, from the list generated with it. A virtualised
 * list, because there are several hundred.
 */
export function LicenceList() {
  const theme = useTheme();
  return (
    <FlatList
      data={LICENCED_PACKAGES}
      keyExtractor={(licencedPackage) =>
        `${licencedPackage.name}@${licencedPackage.version}`
      }
      renderItem={({ item: licencedPackage }) => (
        <LicenceRow licencedPackage={licencedPackage} />
      )}
      ListHeaderComponent={
        <AppText variant="meta" tone="secondary" style={styles.intro}>
          {copy.privacy.legal.licencesIntro(LICENCED_PACKAGES.length)}
        </AppText>
      }
      contentContainerStyle={[
        styles.content,
        { paddingHorizontal: theme.spacing.screenMargin },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 32 },
  intro: { paddingBottom: 8 },
  row: {
    gap: 2,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
