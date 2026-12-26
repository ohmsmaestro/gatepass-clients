import { type ReactNode, useState } from "react";

interface RailTooltipProps {
  /** The name of the control: "Gate activity", "Sign out". */
  text: string;
  children: ReactNode;
  className?: string;
}

interface BubblePosition {
  left: number;
  top: number;
}

/** Gap between the control and its bubble, in pixels. */
const BUBBLE_GAP = 8;

/**
 * The name of a sidebar control while the sidebar is the 56 px icon rail
 * (1024–1279 px, EST-014): a dark bubble to the right of the control on
 * hover and on keyboard focus. The bubble is placed with fixed
 * coordinates because the navigation scrolls and would clip it. It is
 * decoration for sighted users (`aria-hidden`): each control keeps its
 * name for screen readers in visually hidden text. From 1280 px the
 * labels are on screen and the bubble never shows.
 */
const RailTooltip = ({ text, children, className }: RailTooltipProps) => {
  const [bubblePosition, setBubblePosition] = useState<BubblePosition | null>(
    null,
  );

  function showBubble(controlElement: HTMLElement) {
    const controlBounds = controlElement.getBoundingClientRect();
    setBubblePosition({
      left: controlBounds.right + BUBBLE_GAP,
      top: controlBounds.top + controlBounds.height / 2,
    });
  }

  function hideBubble() {
    setBubblePosition(null);
  }

  return (
    <span
      className={className}
      onMouseEnter={(event) => showBubble(event.currentTarget)}
      onMouseLeave={hideBubble}
      onFocus={(event) => showBubble(event.currentTarget)}
      onBlur={hideBubble}
    >
      {children}
      {bubblePosition ? (
        <span
          aria-hidden="true"
          style={{ left: bubblePosition.left, top: bubblePosition.top }}
          className="pointer-events-none fixed z-50 -translate-y-1/2 whitespace-nowrap rounded-sm bg-ink px-2 py-1 text-tiny font-medium text-white shadow-toast xl:hidden"
        >
          {text}
        </span>
      ) : null}
    </span>
  );
};

export default RailTooltip;
