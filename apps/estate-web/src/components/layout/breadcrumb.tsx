import { ChevronRightIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import { Fragment, useSyncExternalStore } from "react";
import { Link, useMatches } from "react-router-dom";
import AuthContext from "@/context/auth-context";
import {
  readRecordCrumb,
  subscribeToRecordCrumb,
} from "@/utils/functions/record-crumb";

/** What a route object carries in `handle`. */
export interface RouteHandle {
  /** Crumbs after the estate name: group, page, record. */
  crumbs: readonly string[];
  title: string;
}

interface Crumb {
  label: string;
  /** Set on the list crumb of a detail page, which is a link. */
  to?: string;
}

function isRouteHandle(handle: unknown): handle is RouteHandle {
  return (
    typeof handle === "object" &&
    handle !== null &&
    Array.isArray((handle as RouteHandle).crumbs)
  );
}

/**
 * "Palm Estate › Today › Gate activity": earlier crumbs muted, last one
 * strong. On a detail page the page crumb is replaced by the record's list
 * (a link) and the record's name: "… › Houses & units › House 12".
 */
const Breadcrumb = () => {
  const { membership } = AuthContext.useContainer();
  const matches = useMatches();
  const recordCrumb = useSyncExternalStore(
    subscribeToRecordCrumb,
    readRecordCrumb,
  );
  const routeHandle = [...matches]
    .reverse()
    .map((match) => match.handle)
    .find(isRouteHandle);

  const routeCrumbs: Crumb[] = (routeHandle?.crumbs ?? []).map(
    (crumbLabel) => ({ label: crumbLabel }),
  );
  const pageCrumbs: Crumb[] = recordCrumb
    ? [
        ...routeCrumbs.slice(0, -1),
        { label: recordCrumb.listLabel, to: recordCrumb.listPath },
        ...(recordCrumb.recordName ? [{ label: recordCrumb.recordName }] : []),
      ]
    : routeCrumbs;
  const crumbs: Crumb[] = [
    { label: membership?.name ?? "Gatepass" },
    ...pageCrumbs,
  ];

  return (
    <nav aria-label="Breadcrumb" className="min-w-0">
      <ol className="flex items-center gap-1.5 text-base">
        {crumbs.map((crumb, crumbPosition) => {
          const isLastCrumb = crumbPosition === crumbs.length - 1;
          return (
            <Fragment key={`${crumb.label}-${crumbPosition}`}>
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
                {crumb.to && !isLastCrumb ? (
                  <Link
                    to={crumb.to}
                    className="rounded-xs hover:text-content hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  crumb.label
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
};

export default Breadcrumb;
