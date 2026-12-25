import { ArrowRightStartOnRectangleIcon } from "@heroicons/react/24/outline";
import { Link } from "react-router-dom";
import { Avatar } from "./avatar";
import IconButton from "./icon-button";

interface LogoutMenuProps {
  fullName: string;
  roleName: string;
  /** Opens the sign-out confirmation (163 · Sign-out confirm). */
  onLogout: () => void;
}

/**
 * The account control of the console. The design has no dropdown: the
 * user row links to My account and a separate icon button signs out.
 */
export const LogoutMenu = ({
  fullName,
  roleName,
  onLogout,
}: LogoutMenuProps) => (
  <div className="flex items-center gap-2 border-t border-line px-3 py-3">
    <Link
      to="/settings/account"
      className="flex min-w-0 flex-1 items-center gap-2 rounded p-1 hover:bg-line-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      <Avatar name={fullName} dimension="sm" />
      <span className="min-w-0">
        <span className="block truncate text-base font-semibold text-content">
          {fullName}
        </span>
        <span className="block truncate text-sm text-content-muted">
          {roleName}
        </span>
      </span>
    </Link>
    <IconButton aria-label="Sign out" onClick={onLogout}>
      <ArrowRightStartOnRectangleIcon className="h-4 w-4" aria-hidden="true" />
    </IconButton>
  </div>
);
