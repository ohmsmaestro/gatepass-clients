/** not designed: "3 new entries · Show" above the gate log (estate PRD 6.4, EST-FR-030). */
import { plural } from "@gatepass/core";

interface NewEntriesPillProps {
  /** Entries that arrived since the list on screen was read. */
  newEntryCount: number;
  onShow: () => void;
}

/**
 * Tells the reader of a filtered or later page that the gates have logged
 * more since it was read, without moving the rows under them. "Show"
 * reads the list again from its first page. Announced politely.
 */
const NewEntriesPill = ({ newEntryCount, onShow }: NewEntriesPillProps) => (
  <div aria-live="polite" className="flex justify-center px-5 pb-3">
    {newEntryCount > 0 ? (
      <span className="inline-flex items-center gap-2 rounded-pill bg-ink px-3 py-1 text-sm font-medium text-white shadow-toast">
        {plural(newEntryCount, "new entry", "new entries")}
        <span aria-hidden="true">·</span>
        <button
          type="button"
          onClick={onShow}
          className="rounded-xs font-semibold text-lime hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-lime"
        >
          Show
        </button>
      </span>
    ) : null}
  </div>
);

export default NewEntriesPill;
