import { CheckIcon } from "@heroicons/react/20/solid";
import { type MouseEvent, createElement, useState } from "react";
import { toast, type ToastOptions } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import type { ApiError } from "@/api/client/request";
import { reportShownError } from "@/utils/functions/error-tracking";

const DEFAULT_DURATION_MILLISECONDS = 5000;

/**
 * The design's toast: dark ink panel, bottom centre (171 · Incidents —
 * incident closed, 180 · Shift roster — published).
 */
function toastOptions(durationMilliseconds: number): ToastOptions {
  return {
    position: "bottom-center",
    autoClose: durationMilliseconds,
    hideProgressBar: true,
    closeOnClick: true,
    pauseOnHover: true,
    draggable: true,
    theme: "dark",
    className:
      "!bg-ink !text-white !rounded-md !shadow-toast !text-base !font-body",
  };
}

/**
 * A success toast as the artboards draw it: the lime tick, no close icon
 * (a click closes it) and a lime countdown hairline when one is shown.
 */
function successToastOptions(durationMilliseconds: number): ToastOptions {
  return {
    ...toastOptions(durationMilliseconds),
    icon: () =>
      createElement(CheckIcon, {
        className: "h-[18px] w-[18px] text-lime",
        "aria-hidden": true,
      }),
    closeButton: false,
    progressClassName: "!bg-lime",
  };
}

/** What an error toast is reporting, for the error report (`error_shown`). */
type ToastErrorSource = Pick<ApiError, "code" | "traceId" | "status">;

/**
 * The error toast. An empty message shows nothing: that is the answer of
 * a request that was cancelled or refused as a double submit, which has
 * nothing to tell the user. Pass the `ApiError` as the third argument so
 * the report carries its code and trace id.
 */
export const NotifyError = (
  message: string,
  durationMilliseconds = DEFAULT_DURATION_MILLISECONDS,
  error?: ToastErrorSource,
) => {
  if (message === "") {
    return undefined;
  }
  reportShownError(error, "toast");
  return toast.error(message, toastOptions(durationMilliseconds));
};

export const NotifySuccess = (
  message: string,
  durationMilliseconds = DEFAULT_DURATION_MILLISECONDS,
) => toast.success(message, successToastOptions(durationMilliseconds));

export const NotifyWarning = (
  message: string,
  durationMilliseconds = DEFAULT_DURATION_MILLISECONDS,
) => toast.warn(message, toastOptions(durationMilliseconds));

interface ToastAction {
  /** The lime words after the divider: "Undo", "View changes". */
  label: string;
  onSelect: () => void;
}

interface ActionToastContentProps {
  message: string;
  action: ToastAction;
  closeToast?: () => void;
}

/** Message, hairline divider and one lime action that works once. */
const ActionToastContent = ({
  message,
  action,
  closeToast,
}: ActionToastContentProps) => {
  const [isUsed, setIsUsed] = useState(false);
  return createElement(
    "span",
    { className: "flex items-center gap-3" },
    createElement("span", { className: "min-w-0" }, message),
    createElement("span", {
      "aria-hidden": true,
      className: "h-4 w-px shrink-0 bg-white/25",
    }),
    createElement(
      "button",
      {
        type: "button",
        disabled: isUsed,
        className:
          "shrink-0 font-semibold text-lime focus:outline-none focus-visible:ring-2 focus-visible:ring-lime disabled:opacity-50",
        onClick: (event: MouseEvent) => {
          event.stopPropagation();
          setIsUsed(true);
          action.onSelect();
          closeToast?.();
        },
      },
      action.label,
    ),
  );
};

/**
 * A success toast with one action (171 · Incidents — incident closed:
 * "Undo"; 180 · Shift roster — published: "View changes"). The countdown
 * hairline shows the time left and does not pause on hover, because the
 * server's window does not pause either; the action works once.
 */
export const NotifySuccessWithAction = (
  message: string,
  action: ToastAction,
  durationMilliseconds = DEFAULT_DURATION_MILLISECONDS,
) =>
  toast.success(
    ({ closeToast }) =>
      createElement(ActionToastContent, { message, action, closeToast }),
    {
      ...successToastOptions(durationMilliseconds),
      hideProgressBar: false,
      pauseOnHover: false,
      pauseOnFocusLoss: false,
      closeOnClick: false,
      draggable: false,
      role: "status",
    },
  );
