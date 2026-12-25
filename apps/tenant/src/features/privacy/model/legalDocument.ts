/** One block of a legal document's text. */
export type LegalBlock =
  | { kind: "heading"; level: 1 | 2 | 3; spans: LegalSpan[] }
  | { kind: "paragraph"; spans: LegalSpan[] }
  | { kind: "listItem"; marker: string; spans: LegalSpan[] };

export interface LegalSpan {
  text: string;
  isBold: boolean;
}

const HEADING_PATTERN = /^(#{1,6})\s+(.*)$/;
const BULLET_PATTERN = /^[-*+]\s+(.*)$/;
const NUMBERED_PATTERN = /^(\d+[.)])\s+(.*)$/;
const BULLET_MARKER = "•";

/** Splits a line into plain and `**bold**` spans; other marks are dropped. */
function spansOf(line: string): LegalSpan[] {
  const spans: LegalSpan[] = [];
  const parts = line.split("**");
  parts.forEach((part, partPosition) => {
    const text = part
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[*_`]/g, "");
    if (text.length > 0) {
      // Odd positions sit between a pair of `**`.
      spans.push({
        text,
        isBold: partPosition % 2 === 1 && partPosition < parts.length - 1,
      });
    }
  });
  return spans;
}

/**
 * The small part of Markdown the platform's legal documents use (`bodyMd`):
 * headings, bullet and numbered lists, paragraphs and bold. Lines of one
 * paragraph are joined; a blank line ends it.
 */
export function parseLegalMarkdown(bodyMarkdown: string): LegalBlock[] {
  const blocks: LegalBlock[] = [];
  let paragraphLines: string[] = [];

  function endParagraph() {
    if (paragraphLines.length > 0) {
      blocks.push({
        kind: "paragraph",
        spans: spansOf(paragraphLines.join(" ")),
      });
      paragraphLines = [];
    }
  }

  for (const rawLine of bodyMarkdown.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (line.length === 0 || /^-{3,}$/.test(line)) {
      endParagraph();
      continue;
    }
    const heading = HEADING_PATTERN.exec(line);
    if (heading) {
      endParagraph();
      const depth = (heading[1] ?? "#").length;
      blocks.push({
        kind: "heading",
        level: depth === 1 ? 1 : depth === 2 ? 2 : 3,
        spans: spansOf(heading[2] ?? ""),
      });
      continue;
    }
    const bullet = BULLET_PATTERN.exec(line);
    const numbered = bullet ? null : NUMBERED_PATTERN.exec(line);
    if (bullet || numbered) {
      endParagraph();
      blocks.push({
        kind: "listItem",
        marker: numbered ? (numbered[1] ?? BULLET_MARKER) : BULLET_MARKER,
        spans: spansOf((bullet ? bullet[1] : numbered?.[2]) ?? ""),
      });
      continue;
    }
    paragraphLines.push(line);
  }
  endParagraph();
  return blocks;
}
