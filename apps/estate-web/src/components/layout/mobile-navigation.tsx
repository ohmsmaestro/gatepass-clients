import { Dialog, Transition } from "@headlessui/react";
import { XMarkIcon } from "@heroicons/react/24/outline";
import { Fragment, useEffect } from "react";
import { useLocation } from "react-router-dom";
import IconButton from "@/components/ui/icon-button";
import SidebarContent from "./sidebar-content";

interface MobileNavigationProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * Navigation drawer below `lg`: the same sidebar content, sliding in from
 * the left. Closes on a link click, Escape, a tap outside and any route
 * change.
 */
const MobileNavigation = ({ isOpen, onClose }: MobileNavigationProps) => {
  const location = useLocation();

  useEffect(() => {
    onClose();
    // Close only when the path changes, not when `onClose` is recreated.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  return (
    <Transition show={isOpen} as={Fragment}>
      <Dialog as="div" className="relative z-50 lg:hidden" onClose={onClose}>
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
        <Transition.Child
          as={Fragment}
          enter="transform ease-gp duration-200"
          enterFrom="-translate-x-full"
          enterTo="translate-x-0"
          leave="transform ease-in duration-150"
          leaveFrom="translate-x-0"
          leaveTo="-translate-x-full"
        >
          <Dialog.Panel className="fixed inset-y-0 left-0 w-72 max-w-[85vw] border-r border-line bg-paper-side">
            <Dialog.Title className="sr-only">Navigation</Dialog.Title>
            <IconButton
              aria-label="Close navigation"
              onClick={onClose}
              className="absolute right-3 top-3"
            >
              <XMarkIcon className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <SidebarContent />
          </Dialog.Panel>
        </Transition.Child>
      </Dialog>
    </Transition>
  );
};

export default MobileNavigation;
