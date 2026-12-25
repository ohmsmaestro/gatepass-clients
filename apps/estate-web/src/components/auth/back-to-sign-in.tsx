import { ChevronLeftIcon } from "@heroicons/react/20/solid";
import { Link } from "react-router-dom";
import { SIGN_IN_PATH } from "@/utils/functions/navigation";

/** "Back to sign in" at the top of the column on secondary pages. */
const BackToSignIn = () => (
  <Link
    to={SIGN_IN_PATH}
    className="-ml-1 inline-flex items-center gap-1 self-start rounded-xs text-md font-semibold text-content-secondary hover:text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
  >
    <ChevronLeftIcon className="h-4 w-4" aria-hidden="true" />
    Back to sign in
  </Link>
);

export default BackToSignIn;
