/**
 * Help, SupportChat, SignOut (64–66).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
import { Help } from "./screens/Help";
import { SignOut } from "./screens/SignOut";
import { SupportChat } from "./screens/SupportChat";

/** Route name → screen, for the routes this feature has built. */
export const supportScreens = {
  Help,
  SupportChat,
  SignOutSheet: SignOut,
} as const;
