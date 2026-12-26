// 147 · Privacy policy (LandlordPrivacyPolicy.dc.html)
// 148 · Terms & conditions (LandlordTerms.dc.html)
// Not designed · Licences, opened from 146 · Help & support (LandlordHelp.dc.html)
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  HeaderBar,
  OfflineBanner,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  TextLink,
  useTheme,
} from "@gatepass/mobile-ui";
import { useCallback, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet } from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import { toAppError } from "../../../shared/api/errors";
import { ArticleCard } from "../../../shared/components/ArticleCard";
import { copy } from "../../../shared/copy/en";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import { useLegalDocument } from "../hooks/useLegalDocument";
import { legalDocumentView } from "../model/legalDocument";
import {
  LEGAL_DOCUMENT_TITLES,
  type LandlordLegalDocumentType,
} from "../model/legalFallback";
import { fixedHeaderScreenStyle } from "../../../shared/components/fixedHeaderScreen";

interface LegalDocumentScreenProps {
  documentType: LandlordLegalDocumentType;
}

/**
 * One legal document as an article card of numbered sections under "Last
 * updated …". Also mounted signed out (the consent line of 106), so it
 * assumes no landlord profile: the document is public, and "Questions?
 * Contact support" (→ 146) is only there with a session. When the document
 * cannot be loaded and none is saved, the bundled design text is shown.
 * Back → the previous screen (142 when there is none and a session exists).
 */
function LegalDocumentScreen({ documentType }: LegalDocumentScreenProps) {
  const theme = useTheme();
  const destinations = useLandlordDestinations();
  const isSignedIn = useSessionStore(
    (session) => session.status === "signedIn",
  );
  const { openSettings } = destinations;
  const openFallback = useCallback(() => {
    if (isSignedIn) {
      openSettings();
    }
  }, [isSignedIn, openSettings]);
  const goBack = useBackWithFallback(openFallback);
  const documentQuery = useLegalDocument(documentType);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const title = LEGAL_DOCUMENT_TITLES[documentType];
  const isLoadingFirstCopy =
    documentQuery.data === undefined && documentQuery.isPending;
  const isShowingBundledCopy =
    documentQuery.data === undefined && documentQuery.isError;
  const view = legalDocumentView(documentType, documentQuery.data);

  function refresh() {
    setIsRefreshing(true);
    void documentQuery.refetch().finally(() => setIsRefreshing(false));
  }

  function renderContent() {
    if (isLoadingFirstCopy) {
      return (
        <SkeletonGroup accessibilityLabel={copy.legalDocument.loading}>
          <SkeletonBlock height={14} width={180} />
          <SkeletonBlock height={420} shape="card" />
        </SkeletonGroup>
      );
    }
    return (
      <>
        {isShowingBundledCopy ? (
          <OfflineBanner
            message={
              toAppError(documentQuery.error).isNetworkError
                ? copy.legalDocument.offlineBundled
                : copy.states.refreshFailed
            }
            retryLabel={copy.common.tryAgain}
            onRetryPress={() => void documentQuery.refetch()}
          />
        ) : (
          <StaleDataBanner
            error={documentQuery.error}
            dataUpdatedAt={documentQuery.dataUpdatedAt}
            onRetryPress={() => void documentQuery.refetch()}
          />
        )}
        {view.lastUpdated ? (
          <AppText variant="label" weight="medium" tone="secondary">
            {copy.legalDocument.lastUpdated(view.lastUpdated)}
          </AppText>
        ) : null}
        <ArticleCard
          accessibilityLabel={title}
          introduction={view.introduction}
          sections={view.sections}
        />
        {isSignedIn ? (
          <TextLink
            leadingText={copy.legalDocument.questions}
            label={copy.legalDocument.contactSupport}
            onPress={destinations.openHelp}
          />
        ) : null}
      </>
    );
  }

  return (
    <Screen isScrollable={false} contentStyle={fixedHeaderScreenStyle}>
      <HeaderBar
        title={title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refresh}
            tintColor={theme.colors.accent}
          />
        }
      >
        {renderContent()}
      </ScrollView>
    </Screen>
  );
}

/** 147 · Privacy policy: `GET /auth/legal/PRIVACY`. */
export function PrivacyPolicyScreen() {
  return <LegalDocumentScreen documentType="PRIVACY" />;
}

/** 148 · Terms & conditions: `GET /auth/legal/LANDLORD_TERMS`. */
export function TermsScreen() {
  return <LegalDocumentScreen documentType="LANDLORD_TERMS" />;
}

/**
 * Not designed: "Licences" in the footer of 146. The open-source licence
 * list, `GET /auth/legal/LICENCES`, drawn like 147 and 148.
 */
export function LicencesScreen() {
  return <LegalDocumentScreen documentType="LICENCES" />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { gap: 16, paddingBottom: 24 },
});
