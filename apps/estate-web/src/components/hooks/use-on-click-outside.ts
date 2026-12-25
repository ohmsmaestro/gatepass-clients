import { type RefObject, useEffect } from "react";

/** Calls `onClickOutside` for a pointer press outside every given element. */
export function useOnClickOutside(
  elementReferences: RefObject<HTMLElement>[],
  onClickOutside: (event: MouseEvent | TouchEvent) => void,
) {
  useEffect(() => {
    function handlePointerDown(event: MouseEvent | TouchEvent) {
      const pressedNode = event.target as Node | null;
      const isInside = elementReferences.some(
        (elementReference) =>
          pressedNode !== null &&
          Boolean(elementReference.current?.contains(pressedNode)),
      );
      if (!isInside) {
        onClickOutside(event);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
    };
  }, [elementReferences, onClickOutside]);
}
