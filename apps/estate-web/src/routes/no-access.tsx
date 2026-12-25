/** not designed: shown when the user's role does not allow a page (EST-FR-006). */
import { LockClosedIcon } from "@heroicons/react/24/outline";
import { Link } from "react-router-dom";
import { useDocumentTitle } from "@/components/hooks/use-document-title";
import AuthContext from "@/context/auth-context";
import { roleLabel } from "@/utils/functions/status";

/**
 * The no-permission state as a page: the route guard sends a role here
 * when it opens a page outside its areas. The sidebar stays, so the way
 * on is one click away.
 */
const NoAccess = () => {
  useDocumentTitle("No access");
  const { membership } = AuthContext.useContainer();

  return (
    <div className="flex min-h-[60vh] w-full flex-col items-center justify-center gap-2 p-8 text-center">
      <span className="mb-2 inline-flex h-[52px] w-[52px] items-center justify-center rounded bg-primary-100 text-primary-500">
        <LockClosedIcon className="h-6 w-6" aria-hidden="true" />
      </span>
      <h1 className="text-title text-content">
        You don’t have access to this page
      </h1>
      <p className="max-w-sm text-base text-content-secondary">
        {membership && membership.role !== "ESTATE_MANAGER"
          ? `Your role is ${roleLabel(membership.role)}. Ask an estate manager.`
          : "Ask an estate manager."}
      </p>
      <Link
        to="/overview"
        className="mt-3 inline-flex h-control items-center rounded bg-primary-500 px-3.5 text-base font-semibold text-white hover:bg-primary-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
      >
        Back to overview
      </Link>
    </div>
  );
};

export default NoAccess;
