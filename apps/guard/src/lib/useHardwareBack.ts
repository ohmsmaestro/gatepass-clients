import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useRef } from "react";
import { BackHandler } from "react-native";

/**
 * Takes over the Android back button while the screen is focused. With no
 * handler the press is swallowed, for screens the design gives no way back
 * from (68, 69, 72).
 */
export function useHardwareBack(onBackPress?: () => void): void {
  const latestHandler = useRef(onBackPress);
  latestHandler.current = onBackPress;

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        () => {
          latestHandler.current?.();
          return true;
        },
      );
      return () => subscription.remove();
    }, []),
  );
}
