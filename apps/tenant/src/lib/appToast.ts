import type { ShowToast, ToastOptions } from "@gatepass/mobile-ui";

/**
 * Toasts from code that is not a component: the global error handler, the
 * watch on the user's homes, link guards. `AppToastBridge` (mounted by
 * App.tsx inside the toast provider) registers the presenter; before it is
 * mounted a toast is dropped, since nothing could show it.
 */
type ToastPresenter = ShowToast;

let presentToast: ToastPresenter | null = null;

/** Called by `AppToastBridge` with the provider's `showToast`, and `null` when it unmounts. */
export function setAppToastPresenter(presenter: ToastPresenter | null): void {
  presentToast = presenter;
}

/** Shows a toast from anywhere in the app. */
export function showAppToast(text: string, options?: ToastOptions): void {
  if (text.length > 0) {
    presentToast?.(text, options);
  }
}
