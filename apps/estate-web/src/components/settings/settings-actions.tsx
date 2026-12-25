import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useOutletContext } from "react-router-dom";

/** What the Settings layout hands to the open tab. */
export interface SettingsOutletContext {
  /** The header's right-hand slot; `null` until the header has drawn. */
  actionsElement: HTMLDivElement | null;
}

interface SettingsActionsProps {
  children: ReactNode;
}

/**
 * Draws a tab's action in the Settings header, beside the H1, as the
 * design does: "Save changes" on Estate & gates, Visitor rules and My
 * account; "Invite a person" on Team & roles.
 */
const SettingsActions = ({ children }: SettingsActionsProps) => {
  const { actionsElement } = useOutletContext<SettingsOutletContext>();
  return actionsElement ? createPortal(children, actionsElement) : null;
};

export default SettingsActions;
