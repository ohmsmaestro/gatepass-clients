import { StackActions } from "@react-navigation/native";
import { useMemo } from "react";
import { navigationRef } from "./navigationRef";
import {
  type LandlordNavigation,
  type LandlordRouteParamList,
  useLandlordNavigation,
} from "./types";

type TabStackName =
  "OverviewStack" | "UnitsStack" | "LedgerStack" | "AccountStack";

/**
 * Parameters that open a screen inside a tab stack from anywhere.
 * `initial: false` keeps the tab's root under the screen, so back leads
 * somewhere sensible.
 */
function tabScreenTarget(
  tabStackName: TabStackName,
  screenName?: string,
  screenParameters?: object,
) {
  return {
    screen: tabStackName,
    params: screenName
      ? { screen: screenName, params: screenParameters, initial: false }
      : undefined,
  };
}

function openTabScreen(
  navigation: LandlordNavigation,
  tabStackName: TabStackName,
  screenName?: string,
  screenParameters?: object,
) {
  navigation.navigate(
    "MainTabs",
    tabScreenTarget(tabStackName, screenName, screenParameters),
  );
}

/**
 * Leaves a flow for a screen inside a tab stack: every flow screen above
 * the tabs is removed, so a form or success screen is never revisited.
 */
function leaveFlowToTabScreen(
  tabStackName: TabStackName,
  screenName?: string,
  screenParameters?: object,
) {
  if (navigationRef.isReady()) {
    navigationRef.dispatch(
      StackActions.popTo(
        "MainTabs",
        tabScreenTarget(tabStackName, screenName, screenParameters),
      ),
    );
  }
}

/**
 * Every place the screens of 111–149 navigate to, by name. Screens call
 * these instead of building nested navigation parameters; routes whose
 * screens are not built yet open their design placeholder.
 */
export function useLandlordDestinations() {
  const navigation = useLandlordNavigation();
  return useMemo(
    () => ({
      // Tab screens.
      openDashboard: () => openTabScreen(navigation, "OverviewStack"),
      openProperties: () => openTabScreen(navigation, "UnitsStack"),
      openPropertyDetail: (
        propertyDetail: LandlordRouteParamList["PropertyDetail"],
      ) =>
        openTabScreen(
          navigation,
          "UnitsStack",
          "PropertyDetail",
          propertyDetail,
        ),
      openUnitDetail: (unitId: string) =>
        openTabScreen(navigation, "UnitsStack", "UnitDetail", { unitId }),
      openLedger: () => openTabScreen(navigation, "LedgerStack"),
      openRecordPayment: (payment?: LandlordRouteParamList["RecordPayment"]) =>
        openTabScreen(navigation, "LedgerStack", "RecordPayment", payment),
      openAccount: () => openTabScreen(navigation, "AccountStack"),

      // Flow screens above the tabs.
      openAddProperty: (propertyId?: string) =>
        navigation.navigate(
          "AddProperty",
          propertyId ? { propertyId } : undefined,
        ),
      openAddUnit: (unit: { unitId?: string; propertyId?: string }) =>
        navigation.navigate("AddUnit", unit),
      openInviteTenant: (unitId?: string) =>
        navigation.navigate("InviteTenant", unitId ? { unitId } : undefined),
      openTenantInvites: (
        filter?: NonNullable<LandlordRouteParamList["TenantInvites"]>["filter"],
      ) =>
        navigation.navigate("TenantInvites", filter ? { filter } : undefined),
      openProposeTerms: (proposal: LandlordRouteParamList["ProposeTerms"]) =>
        navigation.navigate("ProposeTerms", proposal),
      openEndTenancy: (tenancy: LandlordRouteParamList["EndTenancy"]) =>
        navigation.navigate("EndTenancy", tenancy),
      openNotifications: () => navigation.navigate("Notifications"),
      openSettlements: (month?: string) =>
        navigation.navigate("Settlements", month ? { month } : undefined),
      openNotificationSettings: () =>
        navigation.navigate("NotificationSettings"),
      openProfile: () => navigation.navigate("Profile"),
      openSettings: () => navigation.navigate("Settings"),
      openChangePassword: () => navigation.navigate("ChangePassword"),
      openHelp: () => navigation.navigate("Help"),
      openHelpArticle: (articleId: string) =>
        navigation.navigate("HelpArticle", { articleId }),
      openSupportChat: (prefilledMessage?: string) =>
        navigation.navigate(
          "SupportChat",
          prefilledMessage ? { prefilledMessage } : undefined,
        ),
      openPrivacyPolicy: () => navigation.navigate("PrivacyPolicy"),
      openTerms: () => navigation.navigate("Terms"),
      openLicences: () => navigation.navigate("Licences"),
      openYourData: () => navigation.navigate("YourData"),
      openSignOutSheet: () => navigation.navigate("SignOutSheet"),

      openReminders: () => navigation.navigate("Reminders"),
      openCaretakers: () => navigation.navigate("Caretakers"),
      openDispute: (disputeId: string) =>
        navigation.navigate("Dispute", { disputeId }),
      openReceipt: (reference: string, isPaidToEstate = false) =>
        navigation.navigate(
          "Receipt",
          isPaidToEstate ? { reference, isPaidToEstate } : { reference },
        ),
      openKyc: () =>
        navigation.navigate("RegistrationStack", { screen: "Kyc" }),
      openPayoutSetup: () =>
        navigation.navigate("RegistrationStack", { screen: "PayoutSetup" }),
      openPayoutAccount: () =>
        openTabScreen(navigation, "AccountStack", "PayoutAccount"),

      // Leaving a finished flow: the screens above the tabs are removed.
      leaveToDashboard: () => leaveFlowToTabScreen("OverviewStack"),
      leaveToProperties: () => leaveFlowToTabScreen("UnitsStack"),
      leaveToPropertyDetail: (
        propertyDetail: LandlordRouteParamList["PropertyDetail"],
      ) => leaveFlowToTabScreen("UnitsStack", "PropertyDetail", propertyDetail),
      leaveToUnitDetail: (unitId: string) =>
        leaveFlowToTabScreen("UnitsStack", "UnitDetail", { unitId }),
      leaveToLedger: () => leaveFlowToTabScreen("LedgerStack"),
      leaveToAccount: () => leaveFlowToTabScreen("AccountStack"),
      /** Back to 142 from a screen above it (145 "Back to settings"). */
      leaveToSettings: () => {
        if (navigationRef.isReady()) {
          navigationRef.dispatch(StackActions.popTo("Settings"));
        }
      },
    }),
    [navigation],
  );
}

/**
 * Back for a screen that can be the first in history (opened by a link or
 * a push): go back when there is somewhere to go, otherwise run the
 * designed fallback (ARCHITECTURE ADR-04).
 */
export function useBackWithFallback(fallback: () => void): () => void {
  const navigation = useLandlordNavigation();
  return useMemo(
    () => () => {
      if (navigation.canGoBack()) {
        navigation.goBack();
      } else {
        fallback();
      }
    },
    [navigation, fallback],
  );
}
