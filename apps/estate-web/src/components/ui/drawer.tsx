import { Dialog, Transition } from "@headlessui/react";
import { XMarkIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import { Fragment, type ReactNode } from "react";
import IconButton from "./icon-button";

interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  /** `md` 460 px (default) · `sm` 440 px. */
  dimensions?: "sm" | "md";
  /** Sticky footer, usually the form's buttons. */
  footer?: ReactNode;
  children?: ReactNode;
}

/**
 * Right-hand panel on the 24% ink scrim, with its own scroll, a fixed
 * header and a sticky footer.
 */
export const Drawer = ({
  isOpen,
  onClose,
  title,
  description,
  dimensions = "md",
  footer,
  children,
}: DrawerProps) => (
  <Transition appear show={isOpen} as={Fragment}>
    <Dialog as="div" className="relative z-50" onClose={onClose}>
      <Transition.Child
        as={Fragment}
        enter="ease-out duration-200"
        enterFrom="opacity-0"
        enterTo="opacity-100"
        leave="ease-in duration-150"
        leaveFrom="opacity-100"
        leaveTo="opacity-0"
      >
        <div className="fixed inset-0 bg-scrim-drawer" aria-hidden="true" />
      </Transition.Child>

      <div className="fixed inset-y-0 right-0 flex max-w-full">
        <Transition.Child
          as={Fragment}
          enter="transform ease-gp duration-200"
          enterFrom="translate-x-full"
          enterTo="translate-x-0"
          leave="transform ease-in duration-150"
          leaveFrom="translate-x-0"
          leaveTo="translate-x-full"
        >
          <Dialog.Panel
            className={classNames(
              "flex h-full max-w-[100vw] flex-col border-l border-line bg-white shadow-overlay",
              dimensions === "sm" ? "w-drawer-sm" : "w-drawer",
            )}
          >
            <div className="flex items-start justify-between gap-4 border-b border-line-soft px-6 py-4">
              <div>
                <Dialog.Title className="text-[16px] font-semibold leading-6 text-content">
                  {title}
                </Dialog.Title>
                {description ? (
                  <Dialog.Description className="mt-0.5 text-base text-content-secondary">
                    {description}
                  </Dialog.Description>
                ) : null}
              </div>
              <IconButton aria-label="Close" onClick={onClose}>
                <XMarkIcon className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              {children}
            </div>
            {footer ? (
              <div className="flex items-center justify-end gap-2 border-t border-line-soft px-6 py-4">
                {footer}
              </div>
            ) : null}
          </Dialog.Panel>
        </Transition.Child>
      </div>
    </Dialog>
  </Transition>
);
