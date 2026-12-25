import { toast, type ToastOptions } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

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
    className: "!bg-ink !text-white !rounded-md !shadow-toast !text-base",
  };
}

export const NotifyError = (
  message: string,
  durationMilliseconds = DEFAULT_DURATION_MILLISECONDS,
) => toast.error(message, toastOptions(durationMilliseconds));

export const NotifySuccess = (
  message: string,
  durationMilliseconds = DEFAULT_DURATION_MILLISECONDS,
) => toast.success(message, toastOptions(durationMilliseconds));

export const NotifyWarning = (
  message: string,
  durationMilliseconds = DEFAULT_DURATION_MILLISECONDS,
) => toast.warn(message, toastOptions(durationMilliseconds));
