/**
 * Tenancy, AgreementViewer, TermsChange, TermsAccepted (31–33).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
import { AgreementViewer } from "./screens/AgreementViewer";
import { Tenancy as TenancyScreen } from "./screens/Tenancy";
import { TermsAccepted } from "./screens/TermsAccepted";
import { TermsChange } from "./screens/TermsChange";

export { useTenancy } from "./hooks/useTenancy";
export type { Tenancy } from "./api/tenancyApi";

/** Route name → screen, for the routes this feature has built. */
export const tenancyScreens = {
  Tenancy: TenancyScreen,
  AgreementViewer,
  TermsChange,
  TermsAccepted,
} as const;
