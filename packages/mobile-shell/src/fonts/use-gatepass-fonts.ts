import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
} from "@expo-google-fonts/manrope";
import {
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  SpaceGrotesk_700Bold,
} from "@expo-google-fonts/space-grotesk";
import { useFonts } from "expo-font";

/**
 * Loads Manrope (interface) and Space Grotesk (money, codes, tokens).
 * The keys match `mobileFontNames` in `@gatepass/tokens`.
 */
export function useGatepassFonts(): {
  areFontsReady: boolean;
  error: Error | null;
} {
  const [areFontsLoaded, error] = useFonts({
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
    SpaceGrotesk_500Medium,
    SpaceGrotesk_600SemiBold,
    SpaceGrotesk_700Bold,
  });
  return { areFontsReady: areFontsLoaded, error };
}
