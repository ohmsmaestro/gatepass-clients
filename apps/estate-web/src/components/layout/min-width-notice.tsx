/** not designed: the small-screen notice (estate PRD EST-NFR-002, ARCHITECTURE section 8). */
import { ComputerDesktopIcon } from "@heroicons/react/24/outline";

/**
 * Below 1024 px the signed-in console is replaced by this page: its
 * tables, roster and drawers are drawn for a computer. The sign-in pages
 * stay usable on a phone and never show it.
 */
const MinWidthNotice = () => (
  <div className="flex min-h-screen w-full flex-col items-center justify-center gap-3 bg-paper px-6 text-center lg:hidden">
    <span className="inline-flex h-[52px] w-[52px] items-center justify-center rounded bg-primary-100 text-primary-500">
      <ComputerDesktopIcon className="h-6 w-6" aria-hidden="true" />
    </span>
    <h1 className="text-[16px] font-semibold leading-6 text-content">
      The estate console works best on a computer
    </h1>
    <p className="max-w-[320px] text-base text-content-secondary">
      Open it on a screen at least 1024 px wide.
    </p>
  </div>
);

export default MinWidthNotice;
