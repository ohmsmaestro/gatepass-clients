import { ConfirmSheet } from "@gatepass/mobile-ui";
import {
  type NavigationAction,
  useNavigation,
  usePreventRemove,
} from "@react-navigation/native";
import { type ReactNode, useCallback, useRef, useState } from "react";
import { copy } from "../copy/en";

interface UnsavedChangesPrompt {
  /** Render this once inside the screen. */
  unsavedChangesPrompt: ReactNode;
  /**
   * Call right before navigating away on purpose (after a successful
   * save), so the form is not asked about its own success.
   */
  allowLeaving: () => void;
}

/**
 * "Discard changes?" / "Keep editing" / "Discard" when a filled form is
 * left by the back button, the swipe gesture or the Android back key
 * (TICKETS LND-115).
 */
export function useUnsavedChangesPrompt(
  hasUnsavedChanges: boolean,
): UnsavedChangesPrompt {
  const navigation = useNavigation();
  const isLeavingAllowed = useRef(false);
  const [pendingAction, setPendingAction] = useState<NavigationAction | null>(
    null,
  );

  usePreventRemove(hasUnsavedChanges, ({ data }) => {
    if (isLeavingAllowed.current) {
      // Dispatching the same action again lets it through.
      navigation.dispatch(data.action);
      return;
    }
    setPendingAction(data.action);
  });

  const allowLeaving = useCallback(() => {
    isLeavingAllowed.current = true;
  }, []);

  const unsavedChangesPrompt = (
    <ConfirmSheet
      isOpen={pendingAction !== null}
      onClose={() => setPendingAction(null)}
      title={copy.states.discardTitle}
      confirmLabel={copy.states.discard}
      cancelLabel={copy.states.keepEditing}
      isDestructive
      onConfirm={() => {
        const actionToRun = pendingAction;
        setPendingAction(null);
        if (actionToRun !== null) {
          isLeavingAllowed.current = true;
          navigation.dispatch(actionToRun);
        }
      }}
    />
  );

  return { unsavedChangesPrompt, allowLeaving };
}
