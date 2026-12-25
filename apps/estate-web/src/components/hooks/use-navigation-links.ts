import { useMemo } from "react";
import { navigationLinks } from "@/components/layout/navigation-links";
import AuthContext from "@/context/auth-context";

/** The navigation links the signed-in user's areas allow. */
export function useNavigationLinks() {
  const { canAny } = AuthContext.useContainer();
  return useMemo(
    () =>
      navigationLinks.filter((navigationLink) =>
        canAny(navigationLink.requiredAreas),
      ),
    [canAny],
  );
}
