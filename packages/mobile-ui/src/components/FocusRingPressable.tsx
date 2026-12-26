import { type ComponentProps, useState } from "react";
import {
  Pressable,
  type PressableStateCallbackType,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useTheme } from "../theme/ThemeProvider";

/** The design's focus ring: 2 px, drawn 2 px outside the control. */
const FOCUS_RING_WIDTH = 2;
const FOCUS_RING_OFFSET = 2;

export type FocusRingPressableProps = ComponentProps<typeof Pressable> & {
  /**
   * Draws the ring 2 px inside the control instead of outside it: for a
   * control whose parent clips what is drawn outside (a row of a card with
   * `overflow: "hidden"`).
   */
  isFocusRingInset?: boolean;
};

/**
 * A `Pressable` that shows the focus ring (2 px, the theme's `focusRing`
 * colour) while it holds the focus of a keyboard or of switch control.
 * A touch never focuses a control, so nothing changes for touch use. The
 * ring is an outline: it takes no room and moves nothing.
 *
 * Takes the props of `Pressable` unchanged, so it replaces one as is.
 */
export function FocusRingPressable({
  style,
  isFocusRingInset = false,
  onFocus,
  onBlur,
  ...pressableProps
}: FocusRingPressableProps) {
  const theme = useTheme();
  const [isFocused, setFocused] = useState(false);
  const focusRingStyle: ViewStyle = {
    outlineWidth: FOCUS_RING_WIDTH,
    outlineOffset: isFocusRingInset
      ? -(FOCUS_RING_OFFSET + FOCUS_RING_WIDTH)
      : FOCUS_RING_OFFSET,
    outlineStyle: "solid",
    outlineColor: theme.colors.focusRing,
  };

  function styleOf(
    pressState: PressableStateCallbackType,
  ): StyleProp<ViewStyle> {
    const ownStyle = typeof style === "function" ? style(pressState) : style;
    return isFocused ? [ownStyle, focusRingStyle] : ownStyle;
  }

  return (
    <Pressable
      {...pressableProps}
      onFocus={(focusEvent) => {
        setFocused(true);
        onFocus?.(focusEvent);
      }}
      onBlur={(blurEvent) => {
        setFocused(false);
        onBlur?.(blurEvent);
      }}
      style={styleOf}
    />
  );
}
