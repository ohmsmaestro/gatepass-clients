import { useSessionStore } from "@gatepass/mobile-shell";

/**
 * The signed-in person's full name, as the platform writes it in
 * `recordedBy`: an entry they recorded reads "recorded by you". Empty
 * without a session.
 */
export function useViewerName(): string {
  const user = useSessionStore((session) => session.user);
  return user ? `${user.firstName} ${user.lastName}`.trim() : "";
}
