/** not designed: the estate list of a member of several estates (estate PRD EST-FR-005). */
import { Menu } from "@headlessui/react";
import { CheckIcon, ChevronUpDownIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import { Link } from "react-router-dom";
import { plural } from "@gatepass/core";
import type { EstateMembership } from "@/api/interfaces/auth";
import { getEstateUnitCountApi } from "@/api/overview";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { Avatar } from "@/components/ui/avatar";
import AuthContext from "@/context/auth-context";
import { roleLabel } from "@/utils/functions/status";
import RailTooltip from "@/components/ui/rail-tooltip";

const ESTATE_SETTINGS_PATH = "/settings/estate";

const CARD_CLASSES =
  "flex h-11 w-full items-center gap-2 rounded-md border border-line bg-white text-left hover:bg-paper-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-focus";
/** The card's padding; in the icon rail the card is the initials tile alone. */
const CARD_PADDING_CLASSES = "px-2";
const RAIL_CARD_PADDING_CLASSES = "justify-center xl:justify-start xl:px-2";

/** The unit count changes when units are added or imported. */
const UNIT_COUNT_CACHE_TAGS: readonly string[] = ["units"];

interface EstateCardContentProps {
  membership: EstateMembership | null;
  /** Units of the estate; left out of the line until it is known. */
  unitCount: number | undefined;
  collapsesToRail: boolean;
}

/**
 * Initials tile, estate name, "Lekki Phase 1 · 86 units" and the up/down
 * chevrons (160 · Overview).
 */
const EstateCardContent = ({
  membership,
  unitCount,
  collapsesToRail,
}: EstateCardContentProps) => {
  const estateName = membership?.name ?? "";
  const detailLine = [
    membership?.locality,
    unitCount ? plural(unitCount, "unit") : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <>
      <Avatar name={estateName} variant="tile" dimension="sm" />
      <span
        className={
          collapsesToRail
            ? "sr-only xl:not-sr-only xl:min-w-0 xl:flex-1"
            : "min-w-0 flex-1"
        }
      >
        <span className="block truncate text-base font-semibold leading-tight text-content">
          {estateName}
        </span>
        {detailLine ? (
          <span className="block truncate text-tiny leading-tight text-content-secondary">
            {detailLine}
          </span>
        ) : null}
      </span>
      <ChevronUpDownIcon
        className={classNames(
          "h-4 w-4 shrink-0 text-content-muted",
          collapsesToRail && "hidden xl:block",
        )}
        aria-hidden="true"
      />
    </>
  );
};

interface EstateSwitcherProps {
  /** The card is the initials tile alone between 1024 and 1279 px. */
  collapsesToRail?: boolean;
}

/**
 * The estate card of the sidebar (EST-014, EST-048). With one estate it
 * is the designed link to Settings → Estate & gates. A member of several
 * estates (`/auth/me` → `memberships.estates[]`) gets a menu of them,
 * each with the member's role there; choosing one reopens the console in
 * that estate on the overview. "Estate settings" stays reachable from the
 * menu.
 */
const EstateSwitcher = ({ collapsesToRail = false }: EstateSwitcherProps) => {
  const { membership, memberships, switchEstate } = AuthContext.useContainer();
  const unitCountRequest = useFetcher(
    getEstateUnitCountApi,
    { estateId: membership?.estateId },
    ["estateId"],
    { cacheKey: "estate-unit-count", tags: UNIT_COUNT_CACHE_TAGS },
  );

  const cardClasses = classNames(
    CARD_CLASSES,
    collapsesToRail ? RAIL_CARD_PADDING_CLASSES : CARD_PADDING_CLASSES,
  );
  const cardContent = (
    <EstateCardContent
      membership={membership}
      unitCount={unitCountRequest.response?.unitCount}
      collapsesToRail={collapsesToRail}
    />
  );

  function withRailTooltip(cardElement: JSX.Element) {
    return collapsesToRail ? (
      <RailTooltip text={membership?.name ?? ""} className="block">
        {cardElement}
      </RailTooltip>
    ) : (
      cardElement
    );
  }

  if (memberships.length <= 1) {
    return withRailTooltip(
      <Link to={ESTATE_SETTINGS_PATH} className={cardClasses}>
        {cardContent}
      </Link>,
    );
  }

  return (
    <Menu as="div" className="relative">
      {withRailTooltip(
        <Menu.Button className={cardClasses} aria-label="Switch estate">
          {cardContent}
        </Menu.Button>,
      )}
      <Menu.Items
        className={classNames(
          "absolute left-0 top-full z-30 mt-1 max-h-80 overflow-y-auto rounded-md border border-line bg-white py-1 shadow-overlay focus:outline-none",
          collapsesToRail ? "w-56 xl:right-0 xl:w-auto" : "right-0",
        )}
      >
        <p className="px-3 pb-1 pt-1.5 text-tiny text-content-muted">
          Your estates
        </p>
        {memberships.map((estateMembership) => {
          const isCurrent = estateMembership.estateId === membership?.estateId;
          return (
            <Menu.Item key={estateMembership.estateId}>
              {({ active }) => (
                <button
                  type="button"
                  aria-current={isCurrent ? "true" : undefined}
                  onClick={() => {
                    if (!isCurrent) {
                      void switchEstate(estateMembership.estateId);
                    }
                  }}
                  className={classNames(
                    "flex w-full items-center gap-2 px-3 py-1.5 text-left",
                    active && "bg-paper-hover",
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span
                      className={classNames(
                        "block truncate text-base text-content",
                        isCurrent && "font-semibold",
                      )}
                    >
                      {estateMembership.name}
                    </span>
                    <span className="block truncate text-tiny text-content-secondary">
                      {roleLabel(estateMembership.role)}
                    </span>
                  </span>
                  {isCurrent ? (
                    <CheckIcon
                      className="h-4 w-4 shrink-0 text-primary-500"
                      aria-hidden="true"
                    />
                  ) : null}
                </button>
              )}
            </Menu.Item>
          );
        })}
        <div className="mt-1 border-t border-line-soft pt-1">
          <Menu.Item>
            {({ active }) => (
              <Link
                to={ESTATE_SETTINGS_PATH}
                className={classNames(
                  "block px-3 py-1.5 text-base text-content",
                  active && "bg-paper-hover",
                )}
              >
                Estate settings
              </Link>
            )}
          </Menu.Item>
        </div>
      </Menu.Items>
    </Menu>
  );
};

export default EstateSwitcher;
