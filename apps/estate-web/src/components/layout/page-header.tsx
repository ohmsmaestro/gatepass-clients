import { ChevronLeftIcon } from "@heroicons/react/24/outline";
import { type ReactNode, useEffect } from "react";
import { Link } from "react-router-dom";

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

/** Page title row: back, H1 22 px, badge, subtitle and actions. Sets the document title. */
const PageHeader = ({
  title,
  badge,
  subtitle,
  backTo,
  actions,
}: PageHeaderProps) => {
  useEffect(() => {
    document.title = `Gatepass Estate · ${title}`;
  }, [title]);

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
            <h1 className="truncate text-title font-semibold tracking-tight text-content">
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
