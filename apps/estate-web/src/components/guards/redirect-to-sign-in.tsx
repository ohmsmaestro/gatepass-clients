import { Navigate, useLocation } from "react-router-dom";
import { signInPathFor } from "@/utils/functions/navigation";

/**
 * Signed-out guard: any URL that is not a signed-out page goes to sign-in.
 * A console path is kept as `next`, so a deep link opens after sign-in.
 */
const RedirectToSignIn = () => {
  const location = useLocation();
  const requestedPath = `${location.pathname}${location.search}`;
  return <Navigate to={signInPathFor(requestedPath)} replace />;
};

export default RedirectToSignIn;
