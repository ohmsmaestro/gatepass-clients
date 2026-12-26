import { ArrowRightStartOnRectangleIcon } from "@heroicons/react/24/outline";
import classNames from "classnames";
import { Link } from "react-router-dom";
import RailTooltip from "./rail-tooltip";
import { Avatar } from "./avatar";
import IconButton from "./icon-button";

interface LogoutMenuProps {
  fullName: string;
  roleName: string;
  /** Opens the sign-out confirmation (163 · Sign-out confirm). */
  onLogout: () => void;
  /**
   * Between 1024 and 1279 px the row is the foot of the 56 px icon rail:
   * the avatar above the sign-out button, each with a tooltip.
   */
  collapsesToRail?: boolean;
}

/**
 * The account control of the console. The design has no dropdown: the
 * user row links to My account and a separate icon button signs out.
 */
export const LogoutMenu = ({
  fullName,
  roleName,
  onLogout,
  collapsesToRail = false,
}: LogoutMenuProps) => {
  const accountLink = (
    <Link
      to="/settings/account"
      className={classNames(
        "flex min-w-0 items-center gap-2 rounded p-1 hover:bg-line-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-focus",
        collapsesToRail ? "justify-center xl:justify-start" : "flex-1",
      )}
    >
      <Avatar name={fullName} dimension="sm" />
      <span
        className={
          collapsesToRail ? "sr-only xl:not-sr-only xl:min-w-0" : "min-w-0"
        }
      >
        <span className="block truncate text-base font-semibold text-content">
          {fullName}
        </span>
        <span className="block truncate text-sm text-content-muted">
          {roleName}
        </span>
      </span>
    </Link>
  );
  const signOutButton = (
    <IconButton aria-label="Sign out" onClick={onLogout}>
      <ArrowRightStartOnRectangleIcon className="h-4 w-4" aria-hidden="true" />
    </IconButton>
  );

  if (!collapsesToRail) {
    return (
      <div className="flex items-center gap-2 border-t border-line px-3 py-3">
        {accountLink}
        {signOutButton}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1 border-t border-line px-2 py-3 xl:flex-row xl:gap-2 xl:px-3">
      <RailTooltip text={fullName} className="flex min-w-0 xl:flex-1">
        {accountLink}
      </RailTooltip>
      <RailTooltip text="Sign out" className="inline-flex">
        {signOutButton}
      </RailTooltip>
    </div>
  );
};
