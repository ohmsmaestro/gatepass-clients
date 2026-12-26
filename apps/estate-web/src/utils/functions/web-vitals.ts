import { IS_ANALYTICS_ENABLED, track } from "./track";

/**
 * Web vitals per route (EST-021, estate SYSTEM_DESIGN 14.4): LCP, CLS,
 * INP, FCP and TTFB of the page, each sent once through the analytics
 * wrapper as `web_vital_reported`. `track` adds the route in view when
 * the figure is reported (record ids removed), so the figures can be read
 * per route. Nothing is measured and the `web-vitals` package is not even
 * downloaded while analytics is off (no `VITE_ANALYTICS_HOST` and
 * `VITE_ANALYTICS_KEY`).
 */

/** CLS is a small unitless score: kept to four decimals. Times are whole milliseconds. */
const LAYOUT_SHIFT_METRIC = "CLS";
const LAYOUT_SHIFT_DECIMALS = 10_000;

let hasStarted = false;

function roundedValueOf(metricName: string, metricValue: number): number {
  return metricName === LAYOUT_SHIFT_METRIC
    ? Math.round(metricValue * LAYOUT_SHIFT_DECIMALS) / LAYOUT_SHIFT_DECIMALS
    : Math.round(metricValue);
}

/** Starts measuring once; a second call does nothing. */
export function startWebVitals(): void {
  if (hasStarted || !IS_ANALYTICS_ENABLED) {
    return;
  }
  hasStarted = true;
  void import("web-vitals")
    .then(({ onCLS, onFCP, onINP, onLCP, onTTFB }) => {
      for (const observeMetric of [onCLS, onFCP, onINP, onLCP, onTTFB]) {
        observeMetric((metric) => {
          track("web_vital_reported", {
            metric: metric.name,
            value: roundedValueOf(metric.name, metric.value),
            rating: metric.rating,
            navigationType: metric.navigationType,
          });
        });
      }
    })
    .catch(() => {
      // The measuring code could not be loaded: the console works without it.
    });
}
