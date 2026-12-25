interface RefetchHairlineProps {
  /** The region is being read again while its rows stay on screen. */
  isActive: boolean;
}

/**
 * The progress hairline of a list that is being read again (EST-011): a
 * 2 px moving line along the top edge of the region, whose rows stay at
 * 60% opacity. Place it first inside a `relative` region. Not designed.
 */
export const RefetchHairline = ({ isActive }: RefetchHairlineProps) =>
  isActive ? (
    <span
      className="pointer-events-none absolute inset-x-0 top-0 z-10 block h-0.5 overflow-hidden"
      aria-hidden="true"
    >
      <span className="gp-progress-hairline block h-full w-full bg-primary-500" />
    </span>
  ) : null;
