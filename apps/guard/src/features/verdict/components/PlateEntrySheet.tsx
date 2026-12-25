import { BottomSheet, Button, useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import { useEffect, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { gateCache } from "../../../data/repositories/gateCacheRepository";
import {
  type WatchlistEntry,
  strongestWatchlistEntry,
} from "../../../domain/watchlist/watchlist";
import { copy } from "../../../i18n/en";
import { trustedNow } from "../../../services/clock/trustedClock";

interface PlateEntrySheetProps {
  isOpen: boolean;
  plate: string | null;
  onClose: () => void;
  /**
   * The plate as typed, with the watchlist entry it matches, if any
   * (SYSTEM_DESIGN section 8.3: the watchlist is checked on "Save plate").
   */
  onSave: (plate: string | null, watchlistEntry: WatchlistEntry | null) => void;
}

const MAXIMUM_PLATE_LENGTH = 12;

/**
 * Plate entry for a check-in. A stand-in for the PlateSheet route, which
 * has its own ticket: one field and "Save plate" on the shared sheet.
 */
export function PlateEntrySheet({
  isOpen,
  plate,
  onClose,
  onSave,
}: PlateEntrySheetProps) {
  const theme = useTheme();
  const [enteredPlate, setEnteredPlate] = useState(plate ?? "");

  useEffect(() => {
    if (isOpen) {
      setEnteredPlate(plate ?? "");
    }
  }, [isOpen, plate]);

  function handleSave() {
    const trimmedPlate = enteredPlate.trim().toUpperCase();
    if (trimmedPlate === "") {
      onSave(null, null);
      return;
    }
    onSave(
      trimmedPlate,
      strongestWatchlistEntry(
        gateCache.watchlistByPlate(trimmedPlate),
        trustedNow(),
      ),
    );
  }

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={copy.plate.title}>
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
              fontSize: theme.fontSizes.heading,
            },
          ]}
        />
        <Button label={copy.plate.save} onPress={handleSave} />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12 },
  field: { borderWidth: 1, paddingHorizontal: 16, textAlign: "center" },
});
