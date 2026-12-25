/** 163 · Sign-out confirm over the overview (WebSignOut.dc.html) */
import {
  ArrowRightStartOnRectangleIcon,
  BellIcon,
  ExclamationTriangleIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";
import classNames from "classnames";
import type { ComponentType, SVGProps } from "react";
import { logoutApi } from "@/api/auth";
import { useOverlay } from "@/components/hooks/use-overlay";
import { useRequest } from "@/components/hooks/use-request";
import Button from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import AuthContext from "@/context/auth-context";
import LiveCountsContext from "@/context/live-counts-context";
import { track } from "@/utils/functions/track";

const PANEL_VALUE = "sign-out";

interface SignOutNote {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  tone: "success" | "warning";
  text: string;
}

function openIncidentsSentence(openIncidents: number): string {
  return openIncidents === 1
    ? "1 incident is still open"
    : `${openIncidents} incidents are still open`;
}

/**
 * `?panel=sign-out`: the confirm modal over the current page. Opens from
 * the sign-out button of the sidebar's user row.
 */
const SignOutDialog = () => {
  const panel = useOverlay("panel");
  const { logout } = AuthContext.useContainer();
  const { openIncidents } = LiveCountsContext.useContainer();
  const logoutRequest = useRequest(logoutApi);

  async function signOut() {
    // The session ends in this tab even when the request fails.
    track("signout_confirmed", { openIncidents });
    await logoutRequest.makeRequest(undefined);
    logout();
  }

  const signOutNotes: SignOutNote[] = [
    {
      icon: ShieldCheckIcon,
      tone: "success",
      text: "Gates, guards and passes keep working",
    },
    {
      icon: BellIcon,
      tone: "success",
      text: "Emergency alerts still reach you by SMS",
    },
    ...(openIncidents > 0
      ? [
          {
            icon: ExclamationTriangleIcon,
            tone: "warning" as const,
            text: openIncidentsSentence(openIncidents),
          },
        ]
      : []),
  ];

  return (
    <Modal
      isOpen={panel.value === PANEL_VALUE}
      onClose={panel.close}
      title="Sign out of the console?"
      description="You’ll need your password and a code to sign back in on this computer."
      dimensions="md"
      icon={
        <ArrowRightStartOnRectangleIcon
          className="h-6 w-6"
          aria-hidden="true"
        />
      }
      iconTone="danger"
      footer={
        <>
          <Button variant="outline" dimension="md" onClick={panel.close}>
            Stay signed in
          </Button>
          <Button
            variant="danger"
            dimension="md"
            isLoading={logoutRequest.isLoading}
            onClick={signOut}
          >
            Sign out
          </Button>
        </>
      }
    >
      <ul className="rounded-xl bg-paper px-4 py-1.5">
        {signOutNotes.map((signOutNote) => {
          const NoteIcon = signOutNote.icon;
          return (
            <li
              key={signOutNote.text}
              className="flex items-center gap-2.5 py-2 text-base text-content"
            >
              <NoteIcon
                className={classNames(
                  "h-4 w-4 shrink-0",
                  signOutNote.tone === "warning"
                    ? "text-warning-dot"
                    : "text-primary-500",
                )}
                aria-hidden="true"
              />
              {signOutNote.text}
            </li>
          );
        })}
      </ul>
    </Modal>
  );
};

export default SignOutDialog;
