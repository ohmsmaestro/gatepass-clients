/** 207 · Help & support (WebHelp.dc.html): "Common questions" and search results. */
import { ChevronRightIcon } from "@heroicons/react/20/solid";

export interface HelpLinkRow {
  title: string;
  /** Second line: the snippet of a search result. */
  detail?: string;
  /** The article in the help centre; a row without one is plain text. */
  url?: string;
}

interface HelpLinkListProps {
  rows: HelpLinkRow[];
}

const ROW_CLASSES =
  "group -mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-3 rounded px-2 py-3 text-left";

/** Rows with a chevron; each opens its article in a new tab. */
const HelpLinkList = ({ rows }: HelpLinkListProps) => (
  <ul>
    {rows.map((row) => {
      const rowContent = (
        <>
          <span className="min-w-0">
            <span className="block text-base font-medium text-content group-hover:underline">
              {row.title}
            </span>
            {row.detail ? (
              <span className="block text-sm text-content-secondary">
                {row.detail}
              </span>
            ) : null}
          </span>
          <ChevronRightIcon
            className="h-4 w-4 shrink-0 text-content-muted"
            aria-hidden="true"
          />
        </>
      );
      return (
        <li
          key={row.title}
          className="border-b border-line-soft last:border-b-0"
        >
          {row.url ? (
            <a
              href={row.url}
              target="_blank"
              rel="noreferrer"
              className={`${ROW_CLASSES} focus:outline-none focus-visible:ring-2 focus-visible:ring-focus`}
            >
              {rowContent}
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : (
            <div className={ROW_CLASSES}>{rowContent}</div>
          )}
        </li>
      );
    })}
  </ul>
);

export default HelpLinkList;
