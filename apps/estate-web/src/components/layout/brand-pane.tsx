import classNames from "classnames";
import LogoMark from "@/assets/icons/logo-mark";

interface FeedCard {
  tone: "success" | "warning";
  event: string;
  context: string;
  meta: string;
}

/** The three sample feed cards drawn on the brand pane. */
const FEED_CARDS: FeedCard[] = [
  {
    tone: "success",
    event: "Kemi Bello checked in",
    context: "Gate 1",
    meta: "2:14 pm",
  },
  {
    tone: "warning",
    event: "Walk gate needs a guard",
    context: "4 pm",
    meta: "today",
  },
  {
    tone: "success",
    event: "Service charge paid",
    context: "House 22",
    meta: "₦75,000",
  },
];

/** Left pane of the signed-out shell: 560 px, night green. */
const BrandPane = () => (
  <aside className="relative hidden w-[560px] shrink-0 flex-col justify-between overflow-hidden bg-night p-12 text-white min-[1100px]:flex">
    <div
      className="pointer-events-none absolute -bottom-40 -right-40 h-[520px] w-[520px] rounded-pill border border-white/10"
      aria-hidden="true"
    />
    <div
      className="pointer-events-none absolute -bottom-24 -right-24 h-[360px] w-[360px] rounded-pill border border-white/10"
      aria-hidden="true"
    />

    <div className="flex items-center gap-2.5">
      <span className="inline-flex h-8 w-8 items-center justify-center rounded bg-lime text-night">
        <LogoMark className="h-5 w-5" />
      </span>
      <span className="text-[18px] font-semibold">Gatepass</span>
      <span className="rounded-pill border border-lime px-2 py-0.5 text-tiny font-medium text-lime">
        for estates
      </span>
    </div>

    <ul className="relative space-y-2.5" aria-label="Sample activity">
      {FEED_CARDS.map((feedCard) => (
        <li
          key={feedCard.event}
          className="flex items-center gap-3 rounded-lg border border-white/10 bg-white/5 px-4 py-3"
        >
          <span
            className={classNames(
              "h-2 w-2 shrink-0 rounded-pill",
              feedCard.tone === "success" ? "bg-success-dot" : "bg-warning-dot",
            )}
            aria-hidden="true"
          />
          <p className="min-w-0 flex-1 truncate text-base">
            <span className="font-semibold">{feedCard.event}</span>
            <span className="text-white/60"> · {feedCard.context}</span>
          </p>
          <span className="font-figure text-sm tabular-nums text-white/60">
            {feedCard.meta}
          </span>
        </li>
      ))}
    </ul>

    <div className="relative">
      <p className="text-[40px] font-semibold leading-[46px] tracking-tight">
        Every gate, house and naira in your estate,{" "}
        <span className="text-lime">in one place.</span>
      </p>
      <p className="mt-4 max-w-md text-md text-white/70">
        Guards check passes offline. Landlords and tenants share one rent
        record. You see all of it as it happens.
      </p>
    </div>
  </aside>
);

export default BrandPane;
