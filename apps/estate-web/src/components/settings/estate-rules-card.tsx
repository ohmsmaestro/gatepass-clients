/** not designed: "Estate rules" on 199 · Settings — Estate & gates (WebSettings.dc.html) */
import { DocumentTextIcon } from "@heroicons/react/24/outline";
import type { EstateRulesDocument } from "@/api/interfaces/settings";
import Button from "@/components/ui/button";
import { formatDate } from "@/utils/functions/format";

interface EstateRulesCardProps {
  /** `null` while the estate has published no rules. */
  rulesDocument: EstateRulesDocument | null;
  /** Estate managers upload, replace and remove; other roles only read. */
  canEdit: boolean;
  onUpload: () => void;
  onRemove: () => void;
}

/**
 * The estate's house rules: the document's title, when it was last
 * changed and a link to the PDF, with "Replace" and "Remove" for estate
 * managers. Landlords share this document with a tenancy from their app.
 */
const EstateRulesCard = ({
  rulesDocument,
  canEdit,
  onUpload,
  onRemove,
}: EstateRulesCardProps) => (
  <div className="flex flex-wrap items-center gap-3 rounded-md border border-line px-4 py-3">
    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded bg-primary-100 text-primary-500">
      <DocumentTextIcon className="h-5 w-5" aria-hidden="true" />
    </span>
    {rulesDocument ? (
      <div className="min-w-0 flex-1">
        <p className="truncate text-base font-semibold text-content">
          {rulesDocument.title}
        </p>
        <p className="text-sm text-content-secondary">
          {/* Proposed copy */}
          PDF
          {rulesDocument.updatedAt
            ? ` · updated ${formatDate(rulesDocument.updatedAt)}`
            : null}
          {rulesDocument.downloadUrl ? (
            <>
              {" · "}
              <a
                href={rulesDocument.downloadUrl}
                target="_blank"
                rel="noreferrer"
                className="rounded-xs font-semibold text-primary-500 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                {/* Proposed copy */}
                Open
              </a>
            </>
          ) : null}
        </p>
      </div>
    ) : (
      <div className="min-w-0 flex-1">
        <p className="text-base font-semibold text-content">
          {/* Proposed copy */}
          No estate rules yet
        </p>
        <p className="text-sm text-content-secondary">
          {/* Proposed copy */}
          {canEdit
            ? "Upload a PDF so landlords can share it with their tenants."
            : "An estate manager can upload them."}
        </p>
      </div>
    )}
    {canEdit ? (
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" dimension="md" onClick={onUpload}>
          {/* Proposed copy */}
          {rulesDocument ? "Replace" : "Upload rules"}
        </Button>
        {rulesDocument ? (
          <Button variant="ghost-danger" dimension="md" onClick={onRemove}>
            {/* Proposed copy */}
            Remove
          </Button>
        ) : null}
      </div>
    ) : null}
  </div>
);

export default EstateRulesCard;
