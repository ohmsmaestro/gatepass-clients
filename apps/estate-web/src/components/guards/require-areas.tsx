import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import type { ConsoleArea } from "@/api/interfaces/auth";
import AuthContext from "@/context/auth-context";

interface RequireAreasProps {
  /** The user needs at least one of these areas. */
  areas: readonly ConsoleArea[];
  children: ReactNode;
}

/**
 * Route guard. Sends a user without the area to `/no-access`. This is for
 * the interface only: the platform enforces every permission.
 */
const RequireAreas = ({ areas, children }: RequireAreasProps) => {
  const { canAny } = AuthContext.useContainer();
  return canAny(areas) ? <>{children}</> : <Navigate to="/no-access" replace />;
};

export default RequireAreas;
