/**
 * A small reader for the Markdown the platform sends as legal text
 * (`bodyMd`): headings, paragraphs, bullet and numbered lists, bold,
 * emphasis and links. It produces plain data that `MarkdownText` draws as
 * React elements, so no HTML from the document is ever put on the page.
 */
export type MarkdownInline =
  | { kind: "text"; text: string }
  | { kind: "strong"; text: string }
  | { kind: "emphasis"; text: string }
  | { kind: "link"; text: string; href: string };

export type MarkdownBlock =
  | { kind: "heading"; level: number; inlines: MarkdownInline[] }
  | { kind: "paragraph"; inlines: MarkdownInline[] }
  | { kind: "list"; isOrdered: boolean; items: MarkdownInline[][] };

const HEADING_PATTERN = /^(#{1,6})\s+(.*)$/;
const BULLET_ITEM_PATTERN = /^\s*[-*+]\s+(.*)$/;
const NUMBERED_ITEM_PATTERN = /^\s*\d+[.)]\s+(.*)$/;
const INLINE_PATTERN = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
/** A link is followed only to a web page or an email address. */
const SAFE_LINK_PATTERN = /^(https?:\/\/|mailto:)/i;

export function parseMarkdownInlines(text: string): MarkdownInline[] {
  const inlines: MarkdownInline[] = [];
  let textStart = 0;

  for (const inlineMatch of text.matchAll(INLINE_PATTERN)) {
    const matchStart = inlineMatch.index ?? 0;
    if (matchStart > textStart) {
      inlines.push({ kind: "text", text: text.slice(textStart, matchStart) });
    }
    const [matchedText, strongText, emphasisText, linkText, linkAddress] =
      inlineMatch;
    if (strongText !== undefined) {
      inlines.push({ kind: "strong", text: strongText });
    } else if (emphasisText !== undefined) {
      inlines.push({ kind: "emphasis", text: emphasisText });
    } else if (linkText !== undefined && linkAddress !== undefined) {
      inlines.push(
        SAFE_LINK_PATTERN.test(linkAddress)
          ? { kind: "link", text: linkText, href: linkAddress }
          : { kind: "text", text: linkText },
      );
    }
    textStart = matchStart + matchedText.length;
  }

  if (textStart < text.length) {
    inlines.push({ kind: "text", text: text.slice(textStart) });
  }
  return inlines;
}

export function parseMarkdown(markdown: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let paragraphLines: string[] = [];

  function closeParagraph() {
    if (paragraphLines.length > 0) {
      blocks.push({
        kind: "paragraph",
        inlines: parseMarkdownInlines(paragraphLines.join(" ")),
      });
      paragraphLines = [];
    }
  }

  function addListItem(isOrdered: boolean, itemText: string) {
    closeParagraph();
    const lastBlock = blocks[blocks.length - 1];
    const itemInlines = parseMarkdownInlines(itemText);
    if (lastBlock?.kind === "list" && lastBlock.isOrdered === isOrdered) {
      lastBlock.items.push(itemInlines);
    } else {
      blocks.push({ kind: "list", isOrdered, items: [itemInlines] });
    }
  }

  for (const line of markdown.split(/\r?\n/)) {
    const headingMatch = HEADING_PATTERN.exec(line);
    const bulletItemMatch = BULLET_ITEM_PATTERN.exec(line);
    const numberedItemMatch = NUMBERED_ITEM_PATTERN.exec(line);

    if (line.trim() === "") {
      closeParagraph();
    } else if (headingMatch) {
      closeParagraph();
      blocks.push({
        kind: "heading",
        level: (headingMatch[1] ?? "").length,
        inlines: parseMarkdownInlines((headingMatch[2] ?? "").trim()),
      });
    } else if (bulletItemMatch) {
      addListItem(false, bulletItemMatch[1] ?? "");
    } else if (numberedItemMatch) {
      addListItem(true, numberedItemMatch[1] ?? "");
    } else {
      paragraphLines.push(line.trim());
    }
  }

  closeParagraph();
  return blocks;
}
