import { type ComponentRef, useEffect, useRef } from "react";
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";

export interface WheelOption<OptionValue extends string | number> {
  value: OptionValue;
  label: string;
}

interface WheelPickerProps<OptionValue extends string | number> {
  /** Names the wheel for screen readers, e.g. "Hour". */
  accessibilityLabel: string;
  options: readonly WheelOption<OptionValue>[];
  value: OptionValue;
  onChangeValue: (value: OptionValue) => void;
  isDisabled?: boolean;
}

const ROW_HEIGHT = 44;
const VISIBLE_ROW_COUNT = 3;

/**
 * One column of a wheel picker: three rows are visible and the middle one
 * is the choice. The list snaps row by row; a row can also be tapped.
 */
export function WheelPicker<OptionValue extends string | number>({
  accessibilityLabel,
  options,
  value,
  onChangeValue,
  isDisabled = false,
}: WheelPickerProps<OptionValue>) {
  const theme = useTheme();
  const scrollView = useRef<ComponentRef<typeof ScrollView>>(null);
  const selectedPosition = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  /** The row the list last settled on, so a programmatic scroll is not echoed. */
  const settledPosition = useRef(selectedPosition);

  useEffect(() => {
    if (settledPosition.current !== selectedPosition) {
      settledPosition.current = selectedPosition;
      scrollView.current?.scrollTo({
        y: selectedPosition * ROW_HEIGHT,
        animated: true,
      });
    }
  }, [selectedPosition]);

  function settle(scrollEvent: NativeSyntheticEvent<NativeScrollEvent>) {
    const rowPosition = Math.min(
      options.length - 1,
      Math.max(
        0,
        Math.round(scrollEvent.nativeEvent.contentOffset.y / ROW_HEIGHT),
      ),
    );
    const settledOption = options[rowPosition];
    if (settledOption === undefined) {
      return;
    }
    settledPosition.current = rowPosition;
    if (settledOption.value !== value) {
      onChangeValue(settledOption.value);
    }
  }

  return (
    <View
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: options[selectedPosition]?.label }}
      style={[styles.wheel, { opacity: isDisabled ? 0.5 : 1 }]}
    >
      <View
        pointerEvents="none"
        style={[
          styles.selection,
          {
            borderRadius: theme.radii.tile,
            backgroundColor: theme.colors.surfaceAlternate,
            borderColor: theme.colors.border,
          },
        ]}
      />
      <ScrollView
        ref={scrollView}
        scrollEnabled={!isDisabled}
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW_HEIGHT}
        decelerationRate="fast"
        nestedScrollEnabled
        contentOffset={{ x: 0, y: selectedPosition * ROW_HEIGHT }}
        contentContainerStyle={styles.content}
        onMomentumScrollEnd={settle}
        onScrollEndDrag={settle}
      >
        {options.map((option) => {
          const isSelected = option.value === value;
          return (
            <Pressable
              key={String(option.value)}
              accessibilityRole="button"
              accessibilityLabel={option.label}
              accessibilityState={{ selected: isSelected }}
              disabled={isDisabled}
              onPress={() => onChangeValue(option.value)}
              style={styles.row}
            >
              <AppText
                align="center"
                style={{
                  fontFamily: isSelected
                    ? theme.fonts.numeric.bold
                    : theme.fonts.numeric.medium,
                  fontSize: theme.fontSizes.section,
                  fontVariant: ["tabular-nums"],
                  color: isSelected
                    ? theme.colors.textPrimary
                    : theme.colors.textPlaceholder,
                }}
              >
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // A fixed height, as wide as the column it is put in. Not `flex: 1`: in a
  // column of automatic height that collapses the wheel to nothing.
  wheel: { alignSelf: "stretch", height: ROW_HEIGHT * VISIBLE_ROW_COUNT },
  selection: {
    position: "absolute",
    top: ROW_HEIGHT,
    left: 0,
    right: 0,
    height: ROW_HEIGHT,
    borderWidth: 1,
  },
  content: { paddingVertical: ROW_HEIGHT },
  row: { height: ROW_HEIGHT, alignItems: "center", justifyContent: "center" },
});
