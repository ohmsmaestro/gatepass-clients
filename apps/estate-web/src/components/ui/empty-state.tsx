import type { ReactNode } from "react";

interface EmptyStateProps {
  title: string;
  description?: string;
  /** One action that fills the region, e.g. "Add a gate". */
  action?: ReactNode;
}

/** A list or card with nothing in it yet: never a blank rectangle. */
export const EmptyState = ({ title, description, action }: EmptyStateProps) => (
  <div className="flex flex-col items-center gap-1 px-5 py-10 text-center">
    <p className="text-base font-semibold text-content">{title}</p>
    {description ? (
      <p className="max-w-[360px] text-base text-content-secondary">
        {description}
      </p>
    ) : null}
    {action ? <div className="mt-3">{action}</div> : null}
  </div>
);
