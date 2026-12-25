/** not designed: the estate list of a member of several estates (estate PRD EST-FR-005). */
import { Menu } from "@headlessui/react";
import { CheckIcon, ChevronUpDownIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import { Link } from "react-router-dom";
import type { EstateMembership } from "@/api/interfaces/auth";
import { Avatar } from "@/components/ui/avatar";
import AuthContext from "@/context/auth-context";
import { roleLabel } from "@/utils/functions/status";

const ESTATE_SETTINGS_PATH = "/settings/estate";

const CARD_CLASSES =
  "flex h-11 w-full items-center gap-2 rounded-md border border-line bg-white px-2 text-left hover:bg-paper-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-focus";

interface EstateCardContentProps {
  membership: EstateMembership | null;
}

/** Initials tile, estate name, locality and the up/down chevrons. */
const EstateCardContent = ({ membership }: EstateCardContentProps) => {
  const estateName = membership?.name ?? "";
  return (
    <>
      <Avatar name={estateName} variant="tile" dimension="sm" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-base font-semibold leading-tight text-content">
          {estateName}
        </span>
        {membership?.locality ? (
          <span className="block truncate text-tiny leading-tight text-content-secondary">
            {membership.locality}
          </span>
        ) : null}
      </span>
      <ChevronUpDownIcon
        className="h-4 w-4 shrink-0 text-content-muted"
        aria-hidden="true"
      />
    </>
  );
};

/**
 * The estate card of the sidebar (EST-014, EST-048). With one estate it
 * is the designed link to Settings → Estate & gates. A member of several
 * estates (`/auth/me` → `memberships.estates[]`) gets a menu of them,
 * each with the member's role there; choosing one reopens the console in
 * that estate on the overview. "Estate settings" stays reachable from the
 * menu.
 */
const EstateSwitcher = () => {
  const { membership, memberships, switchEstate } = AuthContext.useContainer();

  if (memberships.length <= 1) {
    return (
      <Link to={ESTATE_SETTINGS_PATH} className={CARD_CLASSES}>
        <EstateCardContent membership={membership} />
      </Link>
    );
  }

  return (
    <Menu as="div" className="relative">
      <Menu.Button className={CARD_CLASSES} aria-label="Switch estate">
        <EstateCardContent membership={membership} />
      </Menu.Button>
      <Menu.Items className="absolute inset-x-0 top-full z-30 mt-1 max-h-80 overflow-y-auto rounded-md border border-line bg-white py-1 shadow-overlay focus:outline-none">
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
