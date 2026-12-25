import classNames from "classnames";
import type { ComponentType, ReactNode, SVGProps } from "react";

export type BannerTone = "info" | "warning" | "danger";

interface BannerProps {
  tone: BannerTone;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  children: ReactNode;
  /** Right-aligned button, e.g. "Open". */
  action?: ReactNode;
  className?: string;
}

const BORDER_CLASSES: Record<BannerTone, string> = {
  info: "border-l-info-fg",
  warning: "border-l-warning-strong",
  danger: "border-l-danger-strong",
};

const ICON_CLASSES: Record<BannerTone, string> = {
  info: "text-info-fg",
  warning: "text-warning-fg",
  danger: "text-danger-fg",
};

/**
 * The design's page banner (166 · Watchlist, 189 · Residents): a white
 * card with a 3 px coloured left border, an icon, a sentence and an
 * optional action. A warning or danger banner is announced when it appears.
 */
export const Banner = ({
  tone,
  icon: BannerIcon,
  children,
  action,
  className,
}: BannerProps) => (
  <div
    role={tone === "info" ? "note" : "alert"}
    className={classNames(
      "flex items-start gap-3 rounded-lg border border-l-[3px] border-line bg-white px-4 py-3 text-base text-content",
      BORDER_CLASSES[tone],
      className,
    )}
  >
    <BannerIcon
      className={classNames(
        "mt-0.5 h-[18px] w-[18px] shrink-0",
        ICON_CLASSES[tone],
      )}
      aria-hidden="true"
    />
    <div className="min-w-0 flex-1">{children}</div>
    {action ? <div className="shrink-0">{action}</div> : null}
  </div>
);
