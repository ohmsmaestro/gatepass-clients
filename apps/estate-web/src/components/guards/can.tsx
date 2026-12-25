import type { ReactNode } from "react";
import type { ConsoleArea } from "@/api/interfaces/auth";
import { useCan } from "@/components/hooks/use-can";

interface CanProps {
  /** The area the signed-in role must hold. */
  area: ConsoleArea;
  /** Drawn in place of the children for a role without the area. */
  fallback?: ReactNode;
  children: ReactNode;
}

/**
 * Draws its children only for a role that holds the area:
 * `<Can area="MONEY">…</Can>`. A part of a page the role may not use is
 * left out rather than disabled.
 */
const Can = ({ area, fallback = null, children }: CanProps) => {
  const isAllowed = useCan(area);
  return <>{isAllowed ? children : fallback}</>;
};

export default Can;
