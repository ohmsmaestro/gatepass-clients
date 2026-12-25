import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { StepUpSheet } from "./StepUpSheet";
import type { StepUpPurpose } from "./useStepUpVerification";

/**
 * Shows the PIN sheet and resolves with a single-use step-up token for
 * exactly one mutation, or `null` when the user closed the sheet.
 */
export type RequireStepUp = (purpose: StepUpPurpose) => Promise<string | null>;

const StepUpContext = createContext<RequireStepUp | null>(null);

interface StepUpProviderProps {
  children: ReactNode;
}

/**
 * Owns the one step-up sheet of the app (ADR-09): no screen handles PINs
 * itself, and a token never reaches the query cache.
 */
export function StepUpProvider({ children }: StepUpProviderProps) {
  const [purpose, setPurpose] = useState<StepUpPurpose | null>(null);
  const settle = useRef<((stepUpToken: string | null) => void) | null>(null);

  const finish = useCallback((stepUpToken: string | null) => {
    settle.current?.(stepUpToken);
    settle.current = null;
    setPurpose(null);
  }, []);

  const requireStepUp = useCallback<RequireStepUp>((requestedPurpose) => {
    // A second request while the sheet is up replaces the first.
    settle.current?.(null);
    return new Promise<string | null>((resolve) => {
      settle.current = resolve;
      setPurpose(requestedPurpose);
    });
  }, []);

  const contextValue = useMemo(() => requireStepUp, [requireStepUp]);

  return (
    <StepUpContext.Provider value={contextValue}>
      {children}
      <StepUpSheet
        purpose={purpose}
        onVerified={finish}
        onCancel={() => finish(null)}
      />
    </StepUpContext.Provider>
  );
}

/** `requireStepUp(purpose)`: "Confirm with app PIN" before a sensitive change. */
export function useRequireStepUp(): RequireStepUp {
  const requireStepUp = useContext(StepUpContext);
  if (requireStepUp === null) {
    throw new Error("useRequireStepUp must be used inside <StepUpProvider>.");
  }
  return requireStepUp;
}
