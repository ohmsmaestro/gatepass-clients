import type { ViewStyle } from "react-native";

/**
 * `contentStyle` of a `Screen` that does not scroll as a whole (its header
 * stays put above a list). A scrolling `Screen` pads its content by 16 at
 * the top; without the same 16 here the header of these screens sat 16
 * higher than on every other screen.
 */
export const fixedHeaderScreenStyle: ViewStyle = { paddingTop: 16 };
