import type { ComponentType } from "react";
import type { LandlordRouteName } from "../../navigation/types";
import { EndTenancyScreen } from "./screens/EndTenancyScreen";
import { InviteTenantScreen } from "./screens/InviteTenantScreen";
import { ProposeTermsScreen } from "./screens/ProposeTermsScreen";
import { TenancyEndingScreen } from "./screens/TenancyEndingScreen";
import { TenantInvitedScreen } from "./screens/TenantInvitedScreen";
import { TenantInvitesScreen } from "./screens/TenantInvitesScreen";
import { TermsSentScreen } from "./screens/TermsSentScreen";
import { UnitDetailScreen } from "./screens/UnitDetailScreen";

/**
 * Unit and tenant ledger, invites, terms, end of tenancy (118–125).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
export const tenancyScreens: Partial<Record<LandlordRouteName, ComponentType>> =
  {
    UnitDetail: UnitDetailScreen,
    InviteTenant: InviteTenantScreen,
    TenantInvited: TenantInvitedScreen,
    TenantInvites: TenantInvitesScreen,
    ProposeTerms: ProposeTermsScreen,
    TermsSent: TermsSentScreen,
    EndTenancy: EndTenancyScreen,
    TenancyEnding: TenancyEndingScreen,
  };

export { useTenantInvites } from "./hooks/useTenancyQueries";
