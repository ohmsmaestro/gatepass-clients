import { ChevronLeftIcon } from "@heroicons/react/24/outline";
import { type ReactNode, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { setScreenTitle } from "@/utils/functions/document-title";

interface PageHeaderProps {
  title: string;
  /** Badge next to the title, e.g. a status. */
  badge?: ReactNode;
  subtitle?: string;
  /** Shows a back button to this path. */
  backTo?: string;
  /** Right-aligned buttons (34 px). */
  actions?: ReactNode;
}

/**
 * Page title row: back, H1 22 px, badge, subtitle and actions. Sets the
 * document title. When a page opens, focus moves to its H1 so a keyboard
 * or screen-reader user starts at the top of the new page (estate
 * ARCHITECTURE section 9); an open dialog keeps the focus it has.
 */
const PageHeader = ({
  title,
  badge,
  subtitle,
  backTo,
  actions,
}: PageHeaderProps) => {
  const headingReference = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    setScreenTitle(title);
  }, [title]);

  useEffect(() => {
    const focusedElement = document.activeElement;
    const isInsideDialog =
      focusedElement instanceof HTMLElement &&
      focusedElement.closest('[role="dialog"]') !== null;
    if (!isInsideDialog) {
      headingReference.current?.focus({ preventScroll: true });
    }
  }, []);

  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex min-w-0 items-start gap-3">
        {backTo ? (
          <Link
            to={backTo}
            aria-label="Back"
            className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded border border-line bg-white text-content-secondary hover:bg-paper-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            <ChevronLeftIcon className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : null}
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h1
              ref={headingReference}
              tabIndex={-1}
              className="truncate text-title font-semibold tracking-tight text-content focus:outline-none focus-visible:ring-0 focus-visible:ring-offset-0"
            >
              {title}
            </h1>
            {badge}
          </div>
          {subtitle ? (
            <p className="mt-1 text-base text-content-secondary">{subtitle}</p>
          ) : null}
        </div>
      </div>
      {actions ? (
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
};

export default PageHeader;
