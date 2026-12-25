import { isNigerianPhone } from "@gatepass/core";
import * as yup from "yup";
import type {
  WatchlistAction,
  WatchlistLasts,
} from "@/api/interfaces/watchlist";

/** 167 · Watchlist — ban a visitor (rules from the estate PRD 6.4). */

export const WATCHLIST_NAME_MINIMUM_LENGTH = 2;
export const WATCHLIST_NAME_MAXIMUM_LENGTH = 80;
export const WATCHLIST_REASON_MINIMUM_LENGTH = 5;
export const WATCHLIST_REASON_MAXIMUM_LENGTH = 300;
export const WATCHLIST_PLATE_MAXIMUM_LENGTH = 12;

/** "At the gate" cards, in the design's order; the first is the default. */
export const WATCHLIST_ACTION_OPTIONS: {
  value: WatchlistAction;
  title: string;
  description: string;
}[] = [
  {
    value: "STOP",
    title: "Stop at the gate",
    description: "Guard must refuse entry",
  },
  {
    value: "WARN",
    title: "Warn only",
    description: "Guard checks with the resident",
  },
];

/** "Lasts" choices (platform assumption A-10); 30 days is the default. */
export const WATCHLIST_LASTS_OPTIONS: readonly WatchlistLasts[] = [
  "DAYS_7",
  "DAYS_30",
  "DAYS_90",
  "PERMANENT",
];

export interface WatchlistFormValues {
  nameOrDescription: string;
  /** The national number as typed under the +234 prefix. */
  phone: string;
  plate: string;
  /** Empty for "No linked incident". */
  incidentId: string;
  reason: string;
  action: WatchlistAction;
  lasts: WatchlistLasts;
}

export const watchlistSchema = yup.object({
  nameOrDescription: yup
    .string()
    .trim()
    .required("Enter a name or a description")
    .min(
      WATCHLIST_NAME_MINIMUM_LENGTH,
      `Use at least ${WATCHLIST_NAME_MINIMUM_LENGTH} characters`,
    )
    .max(
      WATCHLIST_NAME_MAXIMUM_LENGTH,
      `Keep it to ${WATCHLIST_NAME_MAXIMUM_LENGTH} characters`,
    ),
  phone: yup
    .string()
    .trim()
    .test(
      "nigerian-phone",
      "Enter a valid Nigerian mobile number",
      (phone) => !phone || isNigerianPhone(phone),
    ),
  plate: yup
    .string()
    .trim()
    .max(
      WATCHLIST_PLATE_MAXIMUM_LENGTH,
      `Keep the plate to ${WATCHLIST_PLATE_MAXIMUM_LENGTH} characters`,
    ),
  incidentId: yup.string(),
  reason: yup
    .string()
    .trim()
    .required("Write the reason guards will see")
    .min(
      WATCHLIST_REASON_MINIMUM_LENGTH,
      `The reason needs at least ${WATCHLIST_REASON_MINIMUM_LENGTH} characters`,
    )
    .max(
      WATCHLIST_REASON_MAXIMUM_LENGTH,
      `Keep the reason to ${WATCHLIST_REASON_MAXIMUM_LENGTH} characters`,
    ),
  action: yup
    .string()
    .oneOf(WATCHLIST_ACTION_OPTIONS.map((actionOption) => actionOption.value))
    .required("Choose what the guard does"),
  lasts: yup
    .string()
    .oneOf(WATCHLIST_LASTS_OPTIONS)
    .required("Choose how long it lasts"),
});

/** `AAA 000 AA`: a plate that reads otherwise is warned about, not refused. */
export const NIGERIAN_PLATE_PATTERN = /^[A-Z]{3}[ -]?\d{3}[ -]?[A-Z]{2}$/;
