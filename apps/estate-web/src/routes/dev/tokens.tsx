/** not designed: the token sheet for Design review (EST-002). Development builds only. */
import { useDocumentTitle } from "@/components/hooks/use-document-title";
import { StatusBadge } from "@/components/ui/status-badge";
import type { StatusTone } from "@/utils/functions/status";

interface Swatch {
  /** The Tailwind colour name: `primary-500`. */
  name: string;
  /** The background class, written out so Tailwind keeps it. */
  className: string;
}

interface SwatchGroup {
  title: string;
  swatches: Swatch[];
}

const SWATCH_GROUPS: SwatchGroup[] = [
  {
    title: "Surfaces and lines",
    swatches: [
      { name: "paper", className: "bg-paper" },
      { name: "paper-brand", className: "bg-paper-brand" },
      { name: "paper-side", className: "bg-paper-side" },
      { name: "paper-hover", className: "bg-paper-hover" },
      { name: "paper-active", className: "bg-paper-active" },
      { name: "paper-selected", className: "bg-paper-selected" },
      { name: "paper-unread", className: "bg-paper-unread" },
      { name: "line", className: "bg-line" },
      { name: "line-soft", className: "bg-line-soft" },
      { name: "line-dashed", className: "bg-line-dashed" },
    ],
  },
  {
    title: "Text",
    swatches: [
      { name: "content", className: "bg-content" },
      { name: "content-label", className: "bg-content-label" },
      { name: "content-nav", className: "bg-content-nav" },
      { name: "content-secondary", className: "bg-content-secondary" },
      { name: "content-muted", className: "bg-content-muted" },
      { name: "ink-brand", className: "bg-ink-brand" },
    ],
  },
  {
    title: "Brand",
    swatches: [
      { name: "primary-50", className: "bg-primary-50" },
      { name: "primary-100", className: "bg-primary-100" },
      { name: "primary-200", className: "bg-primary-200" },
      { name: "primary-300", className: "bg-primary-300" },
      { name: "primary-400", className: "bg-primary-400" },
      { name: "primary-500", className: "bg-primary-500" },
      { name: "primary-600", className: "bg-primary-600" },
      { name: "primary-700", className: "bg-primary-700" },
      { name: "night", className: "bg-night" },
      { name: "lime", className: "bg-lime" },
    ],
  },
  {
    title: "Status",
    swatches: [
      { name: "success-bg", className: "bg-success-bg" },
      { name: "success-fg", className: "bg-success-fg" },
      { name: "success-strong", className: "bg-success-strong" },
      { name: "success-dot", className: "bg-success-dot" },
      { name: "warning-bg", className: "bg-warning-bg" },
      { name: "warning-fg", className: "bg-warning-fg" },
      { name: "warning-strong", className: "bg-warning-strong" },
      { name: "danger-bg", className: "bg-danger-bg" },
      { name: "danger-fg", className: "bg-danger-fg" },
      { name: "danger-strong", className: "bg-danger-strong" },
      { name: "danger-button", className: "bg-danger-button" },
      { name: "danger-badge", className: "bg-danger-badge" },
      { name: "info-bg", className: "bg-info-bg" },
      { name: "info-fg", className: "bg-info-fg" },
      { name: "purple-bg", className: "bg-purple-bg" },
      { name: "purple-fg", className: "bg-purple-fg" },
      { name: "neutral-bg", className: "bg-neutral-bg" },
      { name: "neutral-fg", className: "bg-neutral-fg" },
      { name: "neutral-badge", className: "bg-neutral-badge" },
    ],
  },
  {
    title: "Chart",
    swatches: [
      { name: "chart-1", className: "bg-chart-1" },
      { name: "chart-2", className: "bg-chart-2" },
      { name: "chart-3", className: "bg-chart-3" },
      { name: "chart-4", className: "bg-chart-4" },
    ],
  },
];

const TYPE_SIZES: { name: string; className: string; measure: string }[] = [
  { name: "text-tiny", className: "text-tiny", measure: "11 / 16" },
  { name: "text-sm", className: "text-sm", measure: "12 / 18" },
  { name: "text-base", className: "text-base", measure: "13 / 20" },
  { name: "text-md", className: "text-md", measure: "14 / 20" },
  { name: "text-title", className: "text-title", measure: "22 / 28" },
  { name: "text-stat", className: "text-stat", measure: "26 / 30" },
  { name: "text-hero", className: "text-hero", measure: "34 / 40" },
];

const RADII: { name: string; className: string; measure: string }[] = [
  { name: "rounded-xs", className: "rounded-xs", measure: "4" },
  { name: "rounded-sm", className: "rounded-sm", measure: "6" },
  { name: "rounded", className: "rounded", measure: "8" },
  { name: "rounded-md", className: "rounded-md", measure: "10" },
  { name: "rounded-lg", className: "rounded-lg", measure: "12" },
  { name: "rounded-xl", className: "rounded-xl", measure: "14" },
  { name: "rounded-2xl", className: "rounded-2xl", measure: "16" },
  { name: "rounded-3xl", className: "rounded-3xl", measure: "18" },
  { name: "rounded-pill", className: "rounded-pill", measure: "999" },
];

const BADGE_TONES: StatusTone[] = [
  "success",
  "warning",
  "danger",
  "info",
  "purple",
  "neutral",
];

const SECTION_TITLE_CLASSES = "mb-3 text-md font-semibold text-content";

/**
 * `/dev/tokens`: every colour, type size, radius and badge tone of the
 * console's Tailwind theme on one page, for Design to check against the
 * artboards. The route exists in development builds only.
 */
const DevTokens = () => {
  useDocumentTitle("Design tokens");

  return (
    <div className="space-y-8 pb-10">
      <header>
        <h1 className="text-title font-semibold text-content">Design tokens</h1>
        <p className="mt-1 text-base text-content-secondary">
          The console theme from @gatepass/tokens. Development builds only.
        </p>
      </header>

      {SWATCH_GROUPS.map((swatchGroup) => (
        <section key={swatchGroup.title}>
          <h2 className={SECTION_TITLE_CLASSES}>{swatchGroup.title}</h2>
          <ul className="grid grid-cols-5 gap-3">
            {swatchGroup.swatches.map((swatch) => (
              <li
                key={swatch.name}
                className="overflow-hidden rounded-lg border border-line bg-white"
              >
                <div className={`h-14 ${swatch.className}`} />
                <p className="px-2.5 py-1.5 font-figure text-sm text-content">
                  {swatch.name}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section>
        <h2 className={SECTION_TITLE_CLASSES}>Type scale</h2>
        <ul className="divide-y divide-line-soft rounded-lg border border-line bg-white">
          {TYPE_SIZES.map((typeSize) => (
            <li
              key={typeSize.name}
              className="flex items-baseline gap-6 px-4 py-3"
            >
              <span className="w-40 shrink-0 font-figure text-sm text-content-secondary">
                {typeSize.name} · {typeSize.measure}
              </span>
              <span className={`${typeSize.className} text-content`}>
                Every gate, house and naira
              </span>
              <span
                className={`${typeSize.className} font-figure tabular-nums text-content`}
              >
                ₦75,000 · 482 913
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className={SECTION_TITLE_CLASSES}>Radii</h2>
        <ul className="flex flex-wrap gap-4">
          {RADII.map((radius) => (
            <li key={radius.name} className="text-center">
              <div
                className={`h-16 w-24 border border-line bg-primary-100 ${radius.className}`}
              />
              <p className="mt-1.5 font-figure text-sm text-content">
                {radius.name}
              </p>
              <p className="text-tiny text-content-muted">
                {radius.measure} px
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className={SECTION_TITLE_CLASSES}>Badge tones</h2>
        <ul className="flex flex-wrap gap-3 rounded-lg border border-line bg-white p-4">
          {BADGE_TONES.map((badgeTone) => (
            <li key={badgeTone} className="flex items-center gap-2">
              <StatusBadge
                status={badgeTone}
                label={badgeTone}
                tone={badgeTone}
              />
              <StatusBadge
                status={badgeTone}
                label={`${badgeTone} with dot`}
                tone={badgeTone}
                hasDot
              />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};

export default DevTokens;
