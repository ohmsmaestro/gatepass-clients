import type { ComponentType, ReactNode, SVGProps } from "react";

interface EmptyStateProps {
  /**
   * Icon of the tile above the sentence (estate PRD EST-FR-006: "empty =
   * icon tile, one sentence, and the page's primary action").
   */
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
  title: string;
  description?: string;
  /** One action that fills the region, e.g. "Add a gate". */
  action?: ReactNode;
}

/** A list or card with nothing in it yet: never a blank rectangle. */
export const EmptyState = ({
  icon: TileIcon,
  title,
  description,
  action,
}: EmptyStateProps) => (
  <div className="flex flex-col items-center gap-1 px-5 py-10 text-center">
    {TileIcon ? (
      <span className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded bg-neutral-bg text-content-secondary">
        <TileIcon className="h-5 w-5" aria-hidden="true" />
      </span>
    ) : null}
    <p className="text-base font-semibold text-content">{title}</p>
    {description ? (
      <p className="max-w-[360px] text-base text-content-secondary">
        {description}
      </p>
    ) : null}
    {action ? <div className="mt-3">{action}</div> : null}
  </div>
);
