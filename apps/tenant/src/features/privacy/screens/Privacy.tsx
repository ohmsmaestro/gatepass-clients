// 60 · Privacy & data (Privacy.dc.html)
import {
  AppText,
  Card,
  Footnote,
  HeaderBar,
  Icon,
  type IconName,
  ListCard,
  ListRow,
  Screen,
  SectionHeading,
  SkeletonGroup,
  SkeletonListCard,
  ToggleRow,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { useTenantContext } from "../../../lib/access";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import type { Consent, ConsentType } from "../api/privacyApi";
import { DataExportConfirmSheet } from "../components/DataExportConfirmSheet";
import { useConsents, useSaveConsent } from "../hooks/useConsents";

/** The consents a person can switch; Terms and Privacy are not switches. */
type SwitchableConsentType = keyof typeof copy.privacy.privacy.consents;

/** Design order. Gate photos are on until the person switches them off. */
const SWITCHABLE_CONSENTS: readonly {
  type: SwitchableConsentType;
  isOnByDefault: boolean;
}[] = [
  { type: "GATE_PHOTOS", isOnByDefault: true },
  { type: "RENT_HISTORY_REPORT", isOnByDefault: false },
  { type: "PRODUCT_NEWS", isOnByDefault: false },
];

function isConsentGranted(
  consents: readonly Consent[],
  consentType: ConsentType,
  isOnByDefault: boolean,
): boolean {
  return (
    consents.find((consent) => consent.type === consentType)?.granted ??
    isOnByDefault
  );
}

/**
 * Who sees what, the three consent switches and the NDPA rights. A switch
 * saves at once and returns to where it was, with a toast, when the save
 * fails. With gate photos off, a line says the estate's own rule still
 * applies (TEN-205).
 */
export function Privacy() {
  const navigation = useTenantNavigation();
  const theme = useTheme();
  const showToast = useToast();
  const tenantContext = useTenantContext();
  const consentsQuery = useConsents();
  const saveConsent = useSaveConsent();
  const [isExportSheetOpen, setIsExportSheetOpen] = useState(false);

  const consents = consentsQuery.data;
  const areGatePhotosOff =
    consents !== undefined && !isConsentGranted(consents, "GATE_PHOTOS", true);

  function changeConsent(consentType: ConsentType, isGranted: boolean) {
    saveConsent.mutate(
      { consentType, isGranted },
      {
        onError(thrownValue) {
          const appError = toAppError(thrownValue);
          showToast(
            appError.code === "CONSENT_REQUIRED"
              ? copy.privacy.privacy.consentRequired
              : appError.isNetworkError
                ? generalErrorMessage(appError)
                : copy.privacy.privacy.saveFailed,
          );
        },
      },
    );
  }

  function rightsIcon(iconName: IconName, isDestructive = false) {
    const toneColors = theme.colors.status.deny;
    return (
      <View
        style={[
          styles.iconTile,
          {
            borderRadius: theme.radii.tile,
            backgroundColor: isDestructive
              ? toneColors.background
              : theme.colors.surfaceAlternate,
          },
        ]}
      >
        <Icon
          name={iconName}
          size={20}
          color={isDestructive ? toneColors.text : theme.colors.textSecondary}
        />
      </View>
    );
  }

  const chevron = (
    <Icon
      name="chevronRight"
      size={theme.sizes.iconSmall}
      color={theme.colors.textPlaceholder}
    />
  );

  return (
    <Screen>
      <HeaderBar
        title={copy.privacy.privacy.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.goBack}
      />
      <View style={styles.content}>
        <Card>
          <AppText variant="bodySmall" tone="secondary">
            <AppText variant="bodySmall" weight="bold">
              {copy.privacy.privacy.whoSeesWhatLead}
            </AppText>
            {copy.privacy.privacy.whoSeesWhatBody}
          </AppText>
        </Card>

        <View style={styles.section}>
          <SectionHeading title={copy.privacy.privacy.consentsHeading} />
          {consents !== undefined ? (
            <>
              <Card>
                <View style={styles.toggles}>
                  {SWITCHABLE_CONSENTS.map(({ type, isOnByDefault }) => (
                    <ToggleRow
                      key={type}
                      title={copy.privacy.privacy.consents[type].title}
                      detail={copy.privacy.privacy.consents[type].detail}
                      isOn={isConsentGranted(consents, type, isOnByDefault)}
                      onChangeOn={(isOn) => changeConsent(type, isOn)}
                    />
                  ))}
                </View>
              </Card>
              {areGatePhotosOff ? (
                <Footnote icon="info">
                  {tenantContext
                    ? copy.privacy.privacy.gatePhotosOff(
                        tenantContext.estateName,
                      )
                    : copy.privacy.privacy.gatePhotosOffNoEstate}
                </Footnote>
              ) : null}
            </>
          ) : consentsQuery.isError ? (
            <LoadFailedState
              error={consentsQuery.error}
              title={copy.privacy.privacy.consentsErrorTitle}
              onRetryPress={() => void consentsQuery.refetch()}
              isRetrying={consentsQuery.isRefetching}
            />
          ) : (
            <SkeletonGroup
              accessibilityLabel={copy.privacy.privacy.loadingLabel}
            >
              <SkeletonListCard rowCount={SWITCHABLE_CONSENTS.length} />
            </SkeletonGroup>
          )}
        </View>

        <View style={styles.section}>
          <SectionHeading title={copy.privacy.privacy.rightsHeading} />
          <ListCard>
            <ListRow
              leading={rightsIcon("document")}
              title={copy.privacy.privacy.downloadData}
              subtitle={copy.privacy.privacy.downloadDataDetail}
              trailing={chevron}
              onPress={() => setIsExportSheetOpen(true)}
            />
            <ListRow
              leading={rightsIcon("pencil")}
              title={copy.privacy.privacy.correctData}
              subtitle={copy.privacy.privacy.correctDataDetail}
              trailing={chevron}
              onPress={() =>
                navigation.navigate("SupportChat", {
                  draft: copy.privacy.privacy.correctDataDraft,
                })
              }
            />
            <ListRow
              leading={rightsIcon("shieldCheck")}
              title={copy.privacy.privacy.privacyNotice}
              subtitle={copy.privacy.privacy.privacyNoticeDetail}
              trailing={chevron}
              onPress={() =>
                navigation.navigate("LegalDocument", { type: "PRIVACY" })
              }
            />
            <ListRow
              leading={rightsIcon("trash", true)}
              title={copy.privacy.privacy.deleteAccount}
              subtitle={copy.privacy.privacy.deleteAccountDetail}
              trailing={chevron}
              onPress={() => navigation.navigate("DeleteAccount")}
            />
          </ListCard>
        </View>
      </View>
      <DataExportConfirmSheet
        isOpen={isExportSheetOpen}
        onClose={() => setIsExportSheetOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingBottom: 24 },
  section: { gap: 10 },
  toggles: { gap: 14 },
  iconTile: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});
