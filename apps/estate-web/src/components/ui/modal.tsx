import { Dialog, Transition } from "@headlessui/react";
import { XMarkIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import { Fragment, type ReactNode } from "react";
import IconButton from "./icon-button";

export type ModalDimensions =
  "sm" | "md" | "lg" | "lg500" | "lg540" | "xl" | "xl580" | "2xl" | "screen";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  /** Design widths: sm 440 · md 460 · lg 480 · lg500 500 · lg540 540 · xl 560 · xl580 580 · 2xl 600 · screen. */
  dimensions?: ModalDimensions;
  showCloseIcon?: boolean;
  /** When false, Escape and a click outside do not close the modal. */
  isDismissible?: boolean;
  /** Icon tile shown above the title. */
  icon?: ReactNode;
  /**
   * Tint of the icon tile; `danger` is the red tile of 163 · Sign-out
   * confirm, `warning` the amber one of 177 · Reset guard PIN.
   */
  iconTone?: "primary" | "danger" | "warning";
  footer?: ReactNode;
  children?: ReactNode;
}

const DIMENSION_CLASSES: Record<ModalDimensions, string> = {
  // The narrowest width of the 440–600 range (EST-009); no artboard
  // draws a modal this narrow: 163 · Sign-out confirm measures 460.
  sm: "max-w-[440px]",
  md: "max-w-[460px]",
  lg: "max-w-[480px]",
  // 204 · Settings — Change password.
  lg500: "max-w-[500px]",
  // 191 · Adaeze Obi — suspend access.
  lg540: "max-w-[540px]",
  xl: "max-w-[560px]",
  // 187 · Landlords — invite landlord.
  xl580: "max-w-[580px]",
  "2xl": "max-w-[600px]",
  screen: "max-w-[calc(100vw-80px)]",
};

/**
 * Centred dialog on the 32% ink scrim, with the design's grey footer
 * strip. Headless UI `Dialog` gives the focus trap, Escape to close,
 * `aria-modal` and focus return.
 */
export const Modal = ({
  isOpen,
  onClose,
  title,
  description,
  dimensions = "xl",
  showCloseIcon = true,
  isDismissible = true,
  icon,
  iconTone = "primary",
  footer,
  children,
}: ModalProps) => (
  <Transition appear show={isOpen} as={Fragment}>
    <Dialog
      as="div"
      className="relative z-50"
      onClose={isDismissible ? onClose : () => undefined}
    >
      <Transition.Child
        as={Fragment}
        enter="ease-out duration-200"
        enterFrom="opacity-0"
        enterTo="opacity-100"
        leave="ease-in duration-150"
        leaveFrom="opacity-100"
        leaveTo="opacity-0"
      >
        <div className="fixed inset-0 bg-scrim-modal" aria-hidden="true" />
      </Transition.Child>

      <div className="fixed inset-0 overflow-y-auto">
        <div className="flex min-h-full items-center justify-center p-10">
          <Transition.Child
            as={Fragment}
            enter="ease-gp duration-200"
            enterFrom="opacity-0 scale-95"
            enterTo="opacity-100 scale-100"
            leave="ease-in duration-150"
            leaveFrom="opacity-100 scale-100"
            leaveTo="opacity-0 scale-95"
          >
            <Dialog.Panel
              className={classNames(
                "relative flex max-h-[calc(100vh-80px)] w-full flex-col rounded-xl bg-white text-left shadow-overlay",
                DIMENSION_CLASSES[dimensions],
              )}
            >
              {showCloseIcon ? (
                // The button is positioned by this wrapper: `IconButton` is
                // itself `relative`, for the dot it can carry.
                <div className="absolute right-4 top-4">
                  <IconButton aria-label="Close" onClick={onClose}>
                    <XMarkIcon className="h-4 w-4" aria-hidden="true" />
                  </IconButton>
                </div>
              ) : null}
              <div className="px-6 pt-6">
                {icon ? (
                  <div
                    className={classNames(
                      "mb-4 inline-flex h-[52px] w-[52px] items-center justify-center rounded",
                      iconTone === "danger" && "bg-danger-bg text-danger-fg",
                      iconTone === "warning" && "bg-warning-bg text-warning-fg",
                      iconTone === "primary" &&
                        "bg-primary-100 text-primary-500",
                    )}
                  >
                    {icon}
                  </div>
                ) : null}
                {title ? (
                  <Dialog.Title className="pr-8 text-[16px] font-semibold leading-6 text-content">
                    {title}
                  </Dialog.Title>
                ) : null}
                {description ? (
                  <Dialog.Description className="mt-1 text-base text-content-secondary">
                    {description}
                  </Dialog.Description>
                ) : null}
              </div>
              {children ? (
                <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
                  {children}
                </div>
              ) : (
                <div className="h-5 shrink-0" />
              )}
              {footer ? (
                <div className="flex flex-wrap items-center justify-end gap-2 rounded-b-xl border-t border-line-soft bg-paper-hover px-6 py-4">
                  {footer}
                </div>
              ) : null}
            </Dialog.Panel>
          </Transition.Child>
        </div>
      </div>
    </Dialog>
  </Transition>
);
