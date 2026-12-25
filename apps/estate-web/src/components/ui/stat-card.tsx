import classNames from "classnames";
import type { ComponentType, ReactNode, SVGProps } from "react";
import { Link } from "react-router-dom";
import { Skeleton } from "./skeleton";

interface StatCardProps {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  /** The big number, already formatted: "86", "84 / 86", "95%". */
  figure: string;
  caption?: string;
  /** Right of the label, e.g. a badge. */
  chip?: ReactNode;
  /** Makes the whole card a link. */
  to?: string;
}

const STAT_CARD_CLASSES = "block rounded-lg border border-line bg-white p-4";

/**
 * The design's stat card (181 · Houses & units, 185 · Landlords): icon and
 * label, a 26 px figure in the numeric face, and a caption.
 */
export const StatCard = ({
  icon: StatIcon,
  label,
  figure,
  caption,
  chip,
  to,
}: StatCardProps) => {
  const cardContent = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-1.5 text-base font-medium text-content-secondary">
          <StatIcon
            className="h-4 w-4 shrink-0 text-content-muted"
            aria-hidden="true"
          />
          <span className="truncate">{label}</span>
        </p>
        {chip}
      </div>
      <p className="mt-2 font-figure text-stat font-semibold tabular-nums tracking-tight text-content">
        {figure}
      </p>
      {caption ? (
        <p className="mt-1 text-sm text-content-secondary">{caption}</p>
      ) : null}
    </>
  );

  return to ? (
    <Link
      to={to}
      className={classNames(
        STAT_CARD_CLASSES,
        "hover:bg-paper-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2",
      )}
    >
      {cardContent}
    </Link>
  ) : (
    <div className={STAT_CARD_CLASSES}>{cardContent}</div>
  );
};

interface StatCardGridProps {
  children: ReactNode;
}

/** The 4-up row of stat cards; two across on a narrow screen. */
export const StatCardGrid = ({ children }: StatCardGridProps) => (
  <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{children}</div>
);

interface StatCardSkeletonsProps {
  /** How many cards to draw. */
  cards: number;
  /** Announced to screen readers in place of the bars. */
  label: string;
}

/** The stat row while its figures load. */
export const StatCardSkeletons = ({ cards, label }: StatCardSkeletonsProps) => (
  <div role="status">
    <span className="sr-only">{label}</span>
    <StatCardGrid>
      {Array.from({ length: cards }, (_, cardNumber) => (
        <div key={cardNumber} className={STAT_CARD_CLASSES} aria-hidden="true">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="mt-3 h-7 w-16" />
          <Skeleton className="mt-2 h-3 w-32" />
        </div>
      ))}
    </StatCardGrid>
  </div>
);
