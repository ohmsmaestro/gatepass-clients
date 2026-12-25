import classNames from "classnames";
import { useMemo } from "react";
import {
  type MarkdownBlock,
  type MarkdownInline,
  parseMarkdown,
} from "@/utils/functions/markdown";

interface MarkdownTextProps {
  /** Markdown from the platform, such as a legal document's `bodyMd`. */
  markdown: string;
  className?: string;
}

interface MarkdownInlinesProps {
  inlines: MarkdownInline[];
}

const MarkdownInlines = ({ inlines }: MarkdownInlinesProps) => (
  <>
    {inlines.map((inline, inlinePosition) => {
      switch (inline.kind) {
        case "strong":
          return (
            <strong key={inlinePosition} className="font-semibold text-content">
              {inline.text}
            </strong>
          );
        case "emphasis":
          return <em key={inlinePosition}>{inline.text}</em>;
        case "link":
          return (
            <a
              key={inlinePosition}
              href={inline.href}
              target="_blank"
              rel="noreferrer"
              className="rounded-xs font-semibold text-primary-500 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
            >
              {inline.text}
            </a>
          );
        default:
          return <span key={inlinePosition}>{inline.text}</span>;
      }
    })}
  </>
);

interface MarkdownBlockViewProps {
  block: MarkdownBlock;
}

const MarkdownBlockView = ({ block }: MarkdownBlockViewProps) => {
  if (block.kind === "heading") {
    // The page title is the document's `h1`, so its sections start at `h2`.
    const HeadingTag = block.level <= 2 ? "h2" : "h3";
    return (
      <HeadingTag
        className={classNames(
          "font-semibold text-content [&:not(:first-child)]:mt-5",
          block.level <= 2 ? "text-md" : "text-base",
        )}
      >
        <MarkdownInlines inlines={block.inlines} />
      </HeadingTag>
    );
  }

  if (block.kind === "list") {
    const ListTag = block.isOrdered ? "ol" : "ul";
    return (
      <ListTag
        className={classNames(
          "mt-2 space-y-1 pl-5",
          block.isOrdered ? "list-decimal" : "list-disc",
        )}
      >
        {block.items.map((itemInlines, itemPosition) => (
          <li key={itemPosition}>
            <MarkdownInlines inlines={itemInlines} />
          </li>
        ))}
      </ListTag>
    );
  }

  return (
    <p className="mt-2 first:mt-0">
      <MarkdownInlines inlines={block.inlines} />
    </p>
  );
};

/**
 * Draws platform Markdown as text: headings, paragraphs, lists, bold,
 * emphasis and links. Nothing from the document is inserted as HTML.
 */
export const MarkdownText = ({ markdown, className }: MarkdownTextProps) => {
  const blocks = useMemo(() => parseMarkdown(markdown), [markdown]);

  return (
    <div
      className={classNames(
        "break-words text-base text-content-secondary",
        className,
      )}
    >
      {blocks.map((block, blockPosition) => (
        <MarkdownBlockView key={blockPosition} block={block} />
      ))}
    </div>
  );
};
