import { useNavigation } from "@react-navigation/native";
import { useEffect } from "react";
import { BackHandler } from "react-native";

/**
 * A success screen is left only by its own buttons: the swipe-back gesture
 * is switched off and the Android back button does nothing while the
 * screen is focused, so the form underneath is never revisited.
 */
export function useLockedSuccessScreen(): void {
  const navigation = useNavigation();

  useEffect(() => {
    navigation.setOptions({ gestureEnabled: false });
  }, [navigation]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () =>
      navigation.isFocused(),
    );
    return () => subscription.remove();
  }, [navigation]);
}
