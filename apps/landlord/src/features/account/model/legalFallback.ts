import type { Schema } from "@gatepass/api-client";
import { copy } from "../../../shared/copy/en";
import type { ArticleSection } from "../../../shared/components/ArticleCard";

/** The two documents the landlord app shows (147, 148). */
export type LandlordLegalDocumentType = Extract<
  Schema<"AuthLegalDocumentType">,
  "PRIVACY" | "LANDLORD_TERMS"
>;

export interface LegalDocumentView {
  /** "1 December 2026". */
  lastUpdated: string;
  /** Words before the first numbered section, if any. */
  introduction: string | undefined;
  sections: readonly ArticleSection[];
}

/** The header title of each document: the design's, not the platform's. */
export const LEGAL_DOCUMENT_TITLES: Record<LandlordLegalDocumentType, string> =
  {
    PRIVACY: copy.s147.title,
    LANDLORD_TERMS: copy.s148.title,
  };

/**
 * The design text of 147 and 148, bundled for a first launch offline
 * (TICKETS LND-228): shown when the document cannot be loaded and no copy
 * is saved.
 */
export const LEGAL_DOCUMENT_FALLBACKS: Record<
  LandlordLegalDocumentType,
  LegalDocumentView
> = {
  PRIVACY: {
    lastUpdated: copy.s147.fallbackLastUpdated,
    introduction: undefined,
    sections: copy.s147.sections,
  },
  LANDLORD_TERMS: {
    lastUpdated: copy.s148.fallbackLastUpdated,
    introduction: undefined,
    sections: copy.s148.sections,
  },
};
