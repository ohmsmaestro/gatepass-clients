// Not designed · PlateSheet: one upper-case field, an optional plate photo
// and "Save plate" (GRD-143, GRD-FR-026). Used by 75, 78 and 84.
import { BottomSheetPanel, Button, Icon, useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useEffect, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import type {
  GuardRouteProp,
  GuardStackNavigation,
} from "../../../app/navigation/routes";
import {
  type SavedPlate,
  openCaptureSheet,
} from "../../../app/navigation/sheets";
import { gateCache } from "../../../data/repositories/gateCacheRepository";
import { strongestWatchlistEntry } from "../../../domain/watchlist/watchlist";
import { copy } from "../../../i18n/en";
import { finishSheet } from "../../../lib/sheetResults";
import { trustedNow } from "../../../services/clock/trustedClock";

const MAXIMUM_PLATE_LENGTH = 12;

/**
 * Plate entry for a check-in. Any non-empty value is accepted, because
 * older plate formats are still on the road; it is stored as typed and
 * compared in its normalised form. "Save plate" checks the plate against
 * the cached watchlist (SYSTEM_DESIGN section 8.3) and hands the match to
 * the screen that opened the sheet. Works with no signal; the photo queues.
 */
export function PlateSheet() {
  const theme = useTheme();
  const navigation = useNavigation<GuardStackNavigation>();
  const route = useRoute<GuardRouteProp<"PlateSheet">>();
  const sheetKey = route.params?.sheetKey;
  const [enteredPlate, setEnteredPlate] = useState(route.params?.plate ?? "");
  const [photoMediaId, setPhotoMediaId] = useState<string | null>(null);

  // Closed by a gesture or by the system: the screen that opened it is told.
  useEffect(
    () =>
      navigation.addListener("beforeRemove", () => finishSheet(sheetKey, null)),
    [navigation, sheetKey],
  );

  function handleSave() {
    const plate = enteredPlate.trim().toUpperCase();
    const savedPlate: SavedPlate =
      plate === ""
        ? { plate: null, watchlistEntry: null, photoMediaId: null }
        : {
            plate,
            watchlistEntry: strongestWatchlistEntry(
              gateCache.watchlistByPlate(plate),
              trustedNow(),
            ),
            photoMediaId,
          };
    finishSheet(sheetKey, savedPlate);
    navigation.goBack();
  }

  async function handlePhotoPress() {
    const photo = await openCaptureSheet(navigation, "PLATE_PHOTO");
    if (photo !== null) {
      setPhotoMediaId(photo.mediaId);
    }
  }

  return (
    <BottomSheetPanel title={copy.plate.title} onClose={navigation.goBack}>
      <View style={styles.content}>
        <TextInput
          accessibilityLabel={copy.plate.title}
          value={enteredPlate}
          onChangeText={setEnteredPlate}
          placeholder={copy.plate.placeholder}
          placeholderTextColor={guardDarkColors.text.tertiary}
          autoCapitalize="characters"
          autoCorrect={false}
          autoFocus
          maxLength={MAXIMUM_PLATE_LENGTH}
          returnKeyType="done"
          onSubmitEditing={handleSave}
          maxFontSizeMultiplier={guardDarkSizes.maximumFontSizeMultiplier}
          style={[
            styles.field,
            {
              minHeight: guardDarkSizes.field,
              borderRadius: theme.radii.field,
              borderColor: guardDarkColors.border.strong,
              backgroundColor: guardDarkColors.background.app,
              color: guardDarkColors.text.primary,
              fontFamily: theme.fonts.numeric.semiBold,
              fontVariant: ["tabular-nums"],
              fontSize: theme.fontSizes.heading,
            },
          ]}
        />
        <Button
          variant="secondary"
          label={
            photoMediaId === null ? copy.plate.addPhoto : copy.plate.photoAdded
          }
          leadingIcon={
            <Icon
              name={photoMediaId === null ? "image" : "check"}
              size={theme.sizes.iconSmall}
              color={
                photoMediaId === null
                  ? guardDarkColors.text.primary
                  : guardDarkColors.brand.green
              }
            />
          }
          onPress={() => void handlePhotoPress()}
          style={{ backgroundColor: guardDarkColors.background.cardAlternate }}
        />
        <Button label={copy.plate.save} onPress={handleSave} />
      </View>
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, paddingBottom: 8 },
  field: { borderWidth: 1, paddingHorizontal: 16, textAlign: "center" },
});
