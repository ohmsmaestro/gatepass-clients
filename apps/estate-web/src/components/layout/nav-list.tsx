import { Listbox } from "@headlessui/react";
import { CheckIcon, ChevronDownIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import { useLocation, useNavigate } from "react-router-dom";
import { useNavigationLinks } from "@/components/hooks/use-navigation-links";
import { isNavigationLinkActive } from "./navigation-links";

/**
 * Current-page picker below `lg`: shows where the user is and switches
 * page quickly. It does not replace the drawer.
 */
const NavList = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const allowedLinks = useNavigationLinks();
  const currentLink = allowedLinks.find((navigationLink) =>
    isNavigationLinkActive(navigationLink, location.pathname),
  );

  return (
    <div className="border-b border-line bg-white px-4 py-2 lg:hidden">
      <Listbox
        value={currentLink?.href ?? ""}
        onChange={(selectedHref: string) => navigate(selectedHref)}
      >
        <div className="relative">
          <Listbox.Label className="sr-only">Current page</Listbox.Label>
          <Listbox.Button className="flex h-field w-full items-center justify-between rounded border border-line bg-white px-3 text-base font-semibold text-content focus:outline-none focus-visible:ring-2 focus-visible:ring-focus">
            {currentLink?.name ?? "Go to a page"}
            <ChevronDownIcon
              className="h-4 w-4 text-content-muted"
              aria-hidden="true"
            />
          </Listbox.Button>
          <Listbox.Options className="absolute z-30 mt-1 max-h-80 w-full overflow-auto rounded-md border border-line bg-white p-1 shadow-overlay focus:outline-none">
            {allowedLinks.map((navigationLink) => (
              <Listbox.Option
                key={navigationLink.href}
                value={navigationLink.href}
                className={({ active }) =>
                  classNames(
                    "flex cursor-pointer items-center justify-between rounded-sm px-2.5 py-2 text-base",
                    active ? "bg-line-soft text-content" : "text-content-nav",
                  )
                }
              >
                {({ selected }) => (
                  <>
                    <span className={classNames(selected && "font-semibold")}>
                      {navigationLink.name}
                    </span>
                    {selected ? (
                      <CheckIcon
                        className="h-4 w-4 text-primary-500"
                        aria-hidden="true"
                      />
                    ) : null}
                  </>
                )}
              </Listbox.Option>
            ))}
          </Listbox.Options>
        </div>
      </Listbox>
    </div>
  );
};

export default NavList;
