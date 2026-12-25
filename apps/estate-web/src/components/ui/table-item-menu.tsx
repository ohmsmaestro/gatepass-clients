import { EllipsisVerticalIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import {
  type CSSProperties,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { useOnClickOutside } from "@/components/hooks/use-on-click-outside";

export interface TableItemAction {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  tone?: "default" | "danger";
}

interface TableItemMenuProps {
  /** Screen-reader name, e.g. "Actions for Musa Abubakar". */
  label: string;
  actions: TableItemAction[];
}

const PANEL_WIDTH = 192;
const PANEL_GAP = 8;
const ESTIMATED_ITEM_HEIGHT = 34;

/**
 * The only way to put actions on a table row. The panel is portalled to
 * `document.body` and fixed-positioned from the trigger, so a scrolling
 * table cannot clip it; it flips upward near the bottom of the viewport.
 */
export const TableItemMenu = ({ label, actions }: TableItemMenuProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [panelStyle, setPanelStyle] = useState<CSSProperties>({});
  const triggerReference = useRef<HTMLButtonElement>(null);
  const panelReference = useRef<HTMLDivElement>(null);

  const closeMenu = useCallback(() => setIsOpen(false), []);

  useOnClickOutside([triggerReference, panelReference], closeMenu);

  useLayoutEffect(() => {
    if (!isOpen || !triggerReference.current) {
      return;
    }
    const triggerBox = triggerReference.current.getBoundingClientRect();
    const estimatedPanelHeight = actions.length * ESTIMATED_ITEM_HEIGHT + 8;
    const opensUpward =
      triggerBox.bottom + PANEL_GAP + estimatedPanelHeight > window.innerHeight;
    setPanelStyle({
      width: PANEL_WIDTH,
      left: Math.max(PANEL_GAP, triggerBox.right - PANEL_WIDTH),
      ...(opensUpward
        ? { bottom: window.innerHeight - triggerBox.top + PANEL_GAP }
        : { top: triggerBox.bottom + PANEL_GAP }),
    });
  }, [isOpen, actions.length]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeMenu();
        triggerReference.current?.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", closeMenu, true);
    window.addEventListener("resize", closeMenu);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", closeMenu, true);
      window.removeEventListener("resize", closeMenu);
    };
  }, [isOpen, closeMenu]);

  return (
    <>
      <button
        ref={triggerReference}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={(event) => {
          event.stopPropagation();
          setIsOpen((wasOpen) => !wasOpen);
        }}
        className="inline-flex h-7 w-7 items-center justify-center rounded border border-line bg-white text-content-secondary hover:bg-paper-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
      >
        <EllipsisVerticalIcon className="h-4 w-4" aria-hidden="true" />
      </button>
      {isOpen
        ? createPortal(
            <div
              ref={panelReference}
              role="menu"
              aria-label={label}
              style={panelStyle}
              className="fixed z-50 rounded-md border border-line bg-white p-1 shadow-overlay"
            >
              {actions.map((action) => (
                <button
                  key={action.label}
                  type="button"
                  role="menuitem"
                  disabled={action.disabled}
                  onClick={(event) => {
                    event.stopPropagation();
                    closeMenu();
                    action.onSelect();
                  }}
                  className={classNames(
                    "w-full rounded-sm px-2.5 py-2 text-left text-base hover:bg-line-soft focus:outline-none focus-visible:bg-line-soft disabled:cursor-not-allowed disabled:opacity-50",
                    action.tone === "danger"
                      ? "text-danger-fg"
                      : "text-content",
                  )}
                >
                  {action.label}
                </button>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
};
