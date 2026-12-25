import type { Schema } from "@gatepass/api-client";
import { lagosDayKey, parseDayKey } from "@gatepass/core";
import type { ArticleSection } from "../../../shared/components/ArticleCard";
import {
  LEGAL_DOCUMENT_FALLBACKS,
  type LandlordLegalDocumentType,
  type LegalDocumentView,
} from "./legalFallback";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const HEADING_PATTERN = /^#{1,6}\s+(.*)$/;
/** "1. ", "2) " or "3 - " in front of a heading: the card numbers sections itself. */
const HEADING_NUMBER_PATTERN = /^\d+\s*[.)\-–]\s*/;
const BULLET_PATTERN = /^\s*[-*+]\s+/;

/** `1 December 2026`, on the Lagos calendar. */
export function formatLongDate(timestamp: string): string {
  const calendarDay = parseDayKey(lagosDayKey(timestamp));
  if (calendarDay === null) {
    return "";
  }
  return `${calendarDay.day} ${MONTH_NAMES[calendarDay.month - 1]} ${calendarDay.year}`;
}

/** Plain words of one Markdown line: emphasis marks and link targets removed. */
function plainText(markdownLine: string): string {
  return markdownLine
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/(\*\*|__)(.+?)\1/g, "$2")
    .replace(/(^|[\s(])[*_]([^*_]+)[*_](?=$|[\s).,;:!?])/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
}

/** Lines of one section as paragraphs separated by a blank line. */
function paragraphsFrom(markdownLines: readonly string[]): string {
  const paragraphs: string[] = [];
  let openParagraph: string[] = [];
  function closeParagraph() {
    if (openParagraph.length > 0) {
      paragraphs.push(openParagraph.join(" "));
      openParagraph = [];
    }
  }
  for (const markdownLine of markdownLines) {
    if (markdownLine.trim() === "") {
      closeParagraph();
    } else if (BULLET_PATTERN.test(markdownLine)) {
      closeParagraph();
      paragraphs.push(
        `• ${plainText(markdownLine.replace(BULLET_PATTERN, ""))}`,
      );
    } else {
      openParagraph.push(plainText(markdownLine));
    }
  }
  closeParagraph();
  return paragraphs.join("\n\n");
}

interface ParsedLegalBody {
  introduction: string | undefined;
  sections: ArticleSection[];
}

/**
 * The Markdown body of a legal document as the numbered sections of the
 * article card: every heading starts a section, its own number is dropped,
 * and the words before the first heading become the introduction.
 */
export function parseLegalBody(bodyMarkdown: string): ParsedLegalBody {
  const introductionLines: string[] = [];
  const sections: { title: string; lines: string[] }[] = [];
  for (const markdownLine of bodyMarkdown.split(/\r?\n/)) {
    const headingMatch = HEADING_PATTERN.exec(markdownLine.trim());
    if (headingMatch !== null) {
      sections.push({
        title: plainText(
          (headingMatch[1] ?? "").replace(HEADING_NUMBER_PATTERN, ""),
        ),
        lines: [],
      });
      continue;
    }
    const openSection = sections[sections.length - 1];
    if (openSection === undefined) {
      introductionLines.push(markdownLine);
    } else {
      openSection.lines.push(markdownLine);
    }
  }
  const introduction = paragraphsFrom(introductionLines);
  return {
    introduction: introduction === "" ? undefined : introduction,
    sections: sections.map((section) => ({
      title: section.title,
      body: paragraphsFrom(section.lines),
    })),
  };
}

/**
 * What 147 / 148 draw: the platform's current document, or the bundled
 * design text when there is none to show (also for a body with no words).
 */
export function legalDocumentView(
  documentType: LandlordLegalDocumentType,
  legalDocument: Schema<"AuthLegalDocument"> | undefined,
): LegalDocumentView {
  if (legalDocument === undefined) {
    return LEGAL_DOCUMENT_FALLBACKS[documentType];
  }
  const { introduction, sections } = parseLegalBody(legalDocument.bodyMd);
  if (introduction === undefined && sections.length === 0) {
    return LEGAL_DOCUMENT_FALLBACKS[documentType];
  }
  return {
    lastUpdated: formatLongDate(legalDocument.effectiveAt),
    introduction,
    sections,
  };
}
