import { useEffect } from "react";
import { useRouteError } from "react-router-dom";
import PageError from "@/components/ui/page-error";
import { reportThrownError } from "@/utils/functions/error-tracking";

interface RouteErrorProps {
  /** Set on a router's top route, where no shell is left around the page. */
  isFullPage?: boolean;
}

/**
 * `errorElement` of every route: the page that failed is replaced by the
 * reload prompt while the shell around it stays in place.
 */
const RouteError = ({ isFullPage = false }: RouteErrorProps) => {
  const routeError = useRouteError();
  useEffect(() => {
    reportThrownError(routeError, "boundary");
  }, [routeError]);
  return <PageError error={routeError} isFullPage={isFullPage} />;
};

export default RouteError;
