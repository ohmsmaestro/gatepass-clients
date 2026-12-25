import { Dialog, Transition } from "@headlessui/react";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { Fragment, useEffect } from "react";
import { useOverlay } from "@/components/hooks/use-overlay";
import DesignScreenNote from "@/components/placeholder/design-screen-note";
import { globalOverlays } from "@/routes/route-map";

const PANEL_VALUE = "search";

/**
 * `?panel=search`: command palette, 640 px, on the 40% scrim. Opens from
 * the top-bar trigger and from ⌘K / Ctrl+K on every signed-in page.
 */
const GlobalSearch = () => {
  const panel = useOverlay("panel");
  const { open: openPanel } = panel;
  const overlayState = globalOverlays.find(
    (globalOverlay) => globalOverlay.value === PANEL_VALUE,
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openPanel(PANEL_VALUE);
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [openPanel]);

  return (
    <Transition appear show={panel.value === PANEL_VALUE} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={panel.close}>
        <Transition.Child
          as={Fragment}
          enter="ease-out duration-150"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-100"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <div className="fixed inset-0 bg-scrim-search" aria-hidden="true" />
        </Transition.Child>
        <div className="fixed inset-0 flex items-start justify-center px-4 pt-[12vh]">
          <Dialog.Panel className="w-full max-w-[640px] overflow-hidden rounded-3xl bg-white shadow-overlay">
            <Dialog.Title className="sr-only">Search</Dialog.Title>
            <div className="flex items-center gap-3 border-b border-line-soft px-5">
              <MagnifyingGlassIcon
                className="h-[18px] w-[18px] text-content-muted"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search"
                placeholder="Search"
                className="h-14 w-full bg-transparent text-md text-content placeholder:text-content-muted focus:outline-none"
              />
              <kbd className="rounded-sm border border-line px-1.5 text-tiny text-content-secondary">
                esc
              </kbd>
            </div>
            <div className="p-5">
              <DesignScreenNote
                designScreen={overlayState?.designScreen ?? null}
                component={overlayState?.component}
              />
            </div>
          </Dialog.Panel>
        </div>
      </Dialog>
    </Transition>
  );
};

export default GlobalSearch;
