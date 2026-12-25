// 49 · Settings (Settings.dc.html)
import { formatPhone } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  BottomSheet,
  HeaderBar,
  Icon,
  ListCard,
  ListRow,
  Screen,
  useTheme,
} from "@gatepass/mobile-ui";
import Constants from "expo-constants";
import { type ReactNode, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useCan, useTenantContext } from "../../../lib/access";
import { useHousehold } from "../../household";
import { useTenancy } from "../../tenancy";
import { appVersionLine } from "../model/appVersion";
import {
  householdPeopleCount,
  settingsTenancyDetail,
} from "../model/profileView";

/**
 * What "Terms & policies" lists. `LICENCES` is the open-source list the
 * legal viewer draws itself; it is not a document of the platform.
 */
type ListedLegalDocument = "TERMS" | "PRIVACY" | "LICENCES";

/** The build number of the running binary, when the build sets one. */
function binaryBuildNumber(): string | undefined {
  const buildNumber =
    Platform.OS === "ios"
      ? Constants.expoConfig?.ios?.buildNumber
      : Constants.expoConfig?.android?.versionCode;
  return buildNumber === undefined || buildNumber === null
    ? undefined
    : String(buildNumber);
}

/**
 * The settings index: account, home, app, privacy and support, then "Sign
 * out" with the phone's own name and the version of the binary. A
 * household member has no Tenancy row.
 */
export function Settings() {
  const navigation = useTenantNavigation();
  const user = useSessionStore((session) => session.user);
  const tenantContext = useTenantContext();
  const isOwner = useCan("tenancy.manage");
  const hasHome = tenantContext !== null;
  const householdQuery = useHousehold({ isEnabled: hasHome });
  const tenancyQuery = useTenancy({ isEnabled: hasHome && isOwner });
  const [isLegalSheetOpen, setLegalSheetOpen] = useState(false);

  const settingsCopy = copy.profile.settings;
  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() : "";
  const deviceName = Constants.deviceName;
  const legalDocuments: { type: ListedLegalDocument; label: string }[] = [
    { type: "TERMS", label: settingsCopy.legalTerms },
    { type: "PRIVACY", label: settingsCopy.legalPrivacyNotice },
    { type: "LICENCES", label: settingsCopy.legalLicences },
  ];

  function openLegalDocument(type: ListedLegalDocument) {
    setLegalSheetOpen(false);
    navigation.navigate("LegalDocument", { type });
  }

  return (
    <Screen contentStyle={styles.content}>
      <HeaderBar
        title={settingsCopy.title}
        onBackPress={() => navigation.goBack()}
      />

      <SettingsGroup eyebrow={settingsCopy.accountEyebrow}>
        <ListRow
          title={settingsCopy.personalDetails}
          subtitle={settingsCopy.personalDetailsDetail}
          trailing={<Chevron />}
          onPress={() => navigation.navigate("EditProfile")}
        />
        <ListRow
          title={settingsCopy.phoneNumber}
          subtitle={
            user?.phone ? formatPhone(user.phone) : user?.phoneMasked
          }
          trailing={<Chevron />}
          onPress={() => navigation.navigate("ChangePhone")}
        />
        <ListRow
          title={settingsCopy.passwordAndSecurity}
          subtitle={settingsCopy.passwordAndSecurityDetail}
          trailing={<Chevron />}
          onPress={() => navigation.navigate("Security")}
        />
      </SettingsGroup>

      {hasHome ? (
        <SettingsGroup eyebrow={settingsCopy.homeEyebrow}>
          <ListRow
            title={settingsCopy.householdMembers}
            subtitle={
              householdQuery.data
                ? settingsCopy.householdPeople(
                    householdPeopleCount(householdQuery.data),
                  )
                : undefined
            }
            trailing={<Chevron />}
            onPress={() => navigation.navigate("Household")}
          />
          {isOwner ? (
            <ListRow
              title={settingsCopy.tenancy}
              subtitle={settingsTenancyDetail(
                tenancyQuery.data,
                tenantContext.unitLabel,
              )}
              trailing={<Chevron />}
              onPress={() =>
                navigation.navigate("MainTabs", {
                  screen: "MeStack",
                  params: { screen: "Tenancy" },
                })
              }
            />
          ) : null}
        </SettingsGroup>
      ) : null}

      <SettingsGroup eyebrow={settingsCopy.appEyebrow}>
        <ListRow
          title={settingsCopy.notifications}
          subtitle={settingsCopy.notificationsDetail}
          trailing={<Chevron />}
          onPress={() => navigation.navigate("NotificationSettings")}
        />
      </SettingsGroup>

      <SettingsGroup eyebrow={settingsCopy.privacyAndSupportEyebrow}>
        <ListRow
          title={settingsCopy.privacyAndData}
          subtitle={settingsCopy.privacyAndDataDetail}
          trailing={<Chevron />}
          onPress={() => navigation.navigate("Privacy")}
        />
        <ListRow
          title={settingsCopy.helpAndSupport}
          subtitle={settingsCopy.helpAndSupportDetail}
          trailing={<Chevron />}
          onPress={() => navigation.navigate("Help")}
        />
        <ListRow
          title={settingsCopy.termsAndPolicies}
          subtitle={settingsCopy.termsAndPoliciesDetail}
          trailing={<Chevron />}
          onPress={() => setLegalSheetOpen(true)}
        />
      </SettingsGroup>

      <ListCard>
        <ListRow
          title={settingsCopy.signOut}
          titleTone="deny"
          subtitle={
            deviceName
              ? settingsCopy.signedInAs(fullName, deviceName)
              : settingsCopy.signedInAsNoDevice(fullName)
          }
          onPress={() => navigation.navigate("SignOutSheet")}
        />
      </ListCard>

      <AppText variant="meta" tone="secondary" align="center">
        {appVersionLine({
          version: Constants.expoConfig?.version,
          buildNumber: binaryBuildNumber(),
        })}
      </AppText>

      <BottomSheet
        isOpen={isLegalSheetOpen}
        onClose={() => setLegalSheetOpen(false)}
        title={settingsCopy.legalSheetTitle}
      >
        <View style={styles.sheet}>
          <ListCard accessibilityLabel={settingsCopy.legalSheetTitle}>
            {legalDocuments.map((legalDocument) => (
              <ListRow
                key={legalDocument.type}
                title={legalDocument.label}
                trailing={<Chevron />}
                onPress={() => openLegalDocument(legalDocument.type)}
              />
            ))}
          </ListCard>
        </View>
      </BottomSheet>
    </Screen>
  );
}

/** An uppercase eyebrow over one list card. */
function SettingsGroup({
  eyebrow,
  children,
}: {
  eyebrow: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.group}>
      <AppText variant="eyebrow" tone="secondary" accessibilityRole="header">
        {eyebrow}
      </AppText>
      <ListCard accessibilityLabel={eyebrow}>{children}</ListCard>
    </View>
  );
}

function Chevron() {
  const theme = useTheme();
  return (
    <Icon name="chevronRight" size={18} color={theme.colors.textPlaceholder} />
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 24 },
  group: { gap: 8 },
  sheet: { paddingBottom: 8 },
});
