/** not designed: Estate terms and Privacy; text from GET /auth/legal/{type} (EST-031; estate PRD EST-FR-015). */
import { ChevronLeftIcon } from "@heroicons/react/20/solid";
import { Link, useParams } from "react-router-dom";
import { getLegalDocumentApi } from "@/api/auth";
import type { LegalDocumentType } from "@/api/interfaces/auth";
import AuthColumn from "@/components/auth/auth-column";
import AuthHeading from "@/components/auth/auth-heading";
import BackToSignIn from "@/components/auth/back-to-sign-in";
import { useDocumentTitle } from "@/components/hooks/use-document-title";
import { useFetcher } from "@/components/hooks/use-fetcher";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { MarkdownText } from "@/components/ui/markdown-text";
import { PageLoader } from "@/components/ui/page-loader";
import AuthContext from "@/context/auth-context";
import { formatDate } from "@/utils/functions/format";
import { OVERVIEW_PATH } from "@/utils/functions/setup";

/** The documents the console shows, by the name each has in the address. */
const LEGAL_DOCUMENT_TYPES: Record<string, LegalDocumentType> = {
  "estate-terms": "ESTATE_TERMS",
  privacy: "PRIVACY",
};

const HTTP_NOT_FOUND = 404;
const DEFAULT_TITLE = "Legal";

/** `/legal/estate-terms` and `/legal/ESTATE_TERMS` name the same document. */
function legalDocumentTypeFrom(
  addressName: string | undefined,
): LegalDocumentType | null {
  const normalizedName = (addressName ?? "").toLowerCase().replace(/_/g, "-");
  return LEGAL_DOCUMENT_TYPES[normalizedName] ?? null;
}

/** The way out of a document: sign-in, or the console for a signed-in user. */
const BackLink = () => {
  const { isAuthenticated } = AuthContext.useContainer();

  if (!isAuthenticated) {
    return <BackToSignIn />;
  }
  return (
    <Link
      to={OVERVIEW_PATH}
      className="-ml-1 inline-flex items-center gap-1 self-start rounded-xs text-md font-semibold text-content-secondary hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
    >
      <ChevronLeftIcon className="h-4 w-4" aria-hidden="true" />
      Back to overview
    </Link>
  );
};

const DocumentNotFound = () => {
  useDocumentTitle(DEFAULT_TITLE);
  return (
    <AuthColumn>
      <BackLink />
      <AuthHeading title="We can’t find that document">
        The link may be old. The current Privacy policy and Estate terms are
        linked at the bottom of this page.
      </AuthHeading>
    </AuthColumn>
  );
};

interface LegalDocumentPageProps {
  documentType: LegalDocumentType;
}

const LegalDocumentPage = ({ documentType }: LegalDocumentPageProps) => {
  const documentRequest = useFetcher(
    getLegalDocumentApi,
    { type: documentType },
    ["type"],
  );
  const legalDocument = documentRequest.response;
  useDocumentTitle(legalDocument?.title ?? DEFAULT_TITLE);

  if (documentRequest.error) {
    if (documentRequest.error.status === HTTP_NOT_FOUND) {
      return <DocumentNotFound />;
    }
    return (
      <AuthColumn>
        <BackLink />
        <Callout variant="danger">{documentRequest.error.message}</Callout>
        <Button
          variant="outline"
          dimension="md"
          isBlock
          onClick={() => void documentRequest.makeRequest()}
        >
          Try again
        </Button>
      </AuthColumn>
    );
  }

  if (!legalDocument) {
    return <PageLoader />;
  }

  return (
    <AuthColumn dimension="xl">
      <BackLink />
      <AuthHeading title={legalDocument.title}>
        In effect from {formatDate(legalDocument.effectiveAt)} · Version{" "}
        {legalDocument.version}
      </AuthHeading>
      <article className="rounded-2xl border border-line bg-white px-5 py-5">
        <MarkdownText markdown={legalDocument.bodyMd} />
      </article>
    </AuthColumn>
  );
};

const Legal = () => {
  const { type: addressName } = useParams();
  const documentType = legalDocumentTypeFrom(addressName);

  return documentType ? (
    // A new document is a new page: its request and title start afresh.
    <LegalDocumentPage key={documentType} documentType={documentType} />
  ) : (
    <DocumentNotFound />
  );
};

export default Legal;
