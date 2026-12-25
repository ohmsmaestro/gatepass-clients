import { Menu } from "@headlessui/react";
import { EllipsisHorizontalIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import { buttonClassNames } from "./button";
import type { TableItemAction } from "./table-item-menu";

interface ActionMenuProps {
  /** The button's words: "More". */
  label: string;
  actions: TableItemAction[];
}

/**
 * A page-header button that opens a short menu of actions: "More" on
 * 186 · Emeka Okafor — landlord detail. Nothing is drawn when no action
 * applies.
 */
export const ActionMenu = ({ label, actions }: ActionMenuProps) => {
  if (actions.length === 0) {
    return null;
  }
  return (
    <Menu as="div" className="relative">
      <Menu.Button className={buttonClassNames("outline", "md")}>
        <EllipsisHorizontalIcon className="h-4 w-4" aria-hidden="true" />
        {label}
      </Menu.Button>
      <Menu.Items className="absolute right-0 z-20 mt-1 min-w-[192px] rounded-md border border-line bg-white p-1 shadow-overlay focus:outline-none">
        {actions.map((action) => (
          <Menu.Item key={action.label} disabled={action.disabled}>
            {({ active, disabled }) => (
              <button
                type="button"
                onClick={action.onSelect}
                className={classNames(
                  "w-full whitespace-nowrap rounded-sm px-2.5 py-2 text-left text-base",
                  active && "bg-line-soft",
                  disabled && "cursor-not-allowed opacity-50",
                  action.tone === "danger" ? "text-danger-fg" : "text-content",
                )}
              >
                {action.label}
              </button>
            )}
          </Menu.Item>
        ))}
      </Menu.Items>
    </Menu>
  );
};
