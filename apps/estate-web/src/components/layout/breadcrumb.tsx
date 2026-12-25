import { ChevronRightIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import { Fragment } from "react";
import { useMatches } from "react-router-dom";
import AuthContext from "@/context/auth-context";

/** What a route object carries in `handle`. */
export interface RouteHandle {
  /** Crumbs after the estate name: group, page, record. */
  crumbs: readonly string[];
  title: string;
}

function isRouteHandle(handle: unknown): handle is RouteHandle {
  return (
    typeof handle === "object" &&
    handle !== null &&
    Array.isArray((handle as RouteHandle).crumbs)
  );
}

/** "Palm Estate › Today › Gate activity": earlier crumbs muted, last one strong. */
const Breadcrumb = () => {
  const { membership } = AuthContext.useContainer();
  const matches = useMatches();
  const routeHandle = [...matches]
    .reverse()
    .map((match) => match.handle)
    .find(isRouteHandle);

  const crumbs = [
    membership?.name ?? "Gatepass",
    ...(routeHandle?.crumbs ?? []),
  ];

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex items-center gap-1.5 text-base">
        {crumbs.map((crumb, crumbPosition) => {
          const isLastCrumb = crumbPosition === crumbs.length - 1;
          return (
            <Fragment key={`${crumb}-${crumbPosition}`}>
              {crumbPosition > 0 ? (
                <ChevronRightIcon
                  className="h-3 w-3 shrink-0 text-content-muted"
                  aria-hidden="true"
                />
              ) : null}
              <li
                aria-current={isLastCrumb ? "page" : undefined}
                className={classNames(
                  "truncate",
                  isLastCrumb
                    ? "font-medium text-content"
                    : "text-content-muted",
                )}
              >
                {crumb}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
};

export default Breadcrumb;
