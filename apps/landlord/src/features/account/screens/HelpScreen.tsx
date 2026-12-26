// 146 · Help & support (LandlordHelp.dc.html)
import {
  AppText,
  EmptyState,
  HeaderBar,
  Icon,
  ListCard,
  ListRow,
  OfflineBanner,
  Screen,
  SearchField,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonListCard,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useEffect, useState } from "react";
import {
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import { toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import { HelpFooterLinks } from "../components/HelpFooterLinks";
import { SupportTile } from "../components/SupportTile";
import { useHelp, useSupportChannels } from "../hooks/useHelpArticles";
import {
  helpArticlesFrom,
  helpContactFrom,
  searchHelpArticles,
  telephoneLink,
  whatsAppLink,
} from "../model/helpArticles";
import { analytics } from "../../../shared/analytics/analytics";
import { fixedHeaderScreenStyle } from "../../../shared/components/fixedHeaderScreen";

/**
 * Support hub: search over the common questions, "Landlord desk" (support
 * chat, or WhatsApp when the chat is switched off), "Call us" (the
 * dialler), the questions (→ the article) and the footer links to 148, 147
 * and the licences page. When the help content cannot be loaded and none is
 * saved, the five designed questions are shown from the app. Back → the
 * previous screen (142 when there is none).
 */
const MINIMUM_TRACKED_SEARCH_LENGTH = 2;
const SEARCH_PAUSE_MILLISECONDS = 1_000;

export function HelpScreen() {
  const theme = useTheme();
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openSettings);
  const showToast = useToast();
  const helpQuery = useHelp();
  const supportChannels = useSupportChannels();
  const [searchText, setSearchText] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);

  const contact = helpContactFrom(helpQuery.data);
  const articles = helpArticlesFrom(helpQuery.data);
  const shownArticles = searchHelpArticles(articles, searchText);
  // One event per search, once the typing has paused.
  const settledSearchText = searchText.trim();
  const hasSearchResults = shownArticles.length > 0;
  useEffect(() => {
    if (settledSearchText.length < MINIMUM_TRACKED_SEARCH_LENGTH) {
      return undefined;
    }
    const pauseTimer = setTimeout(() => {
      analytics.track("lnd_help_search", { has_results: hasSearchResults });
    }, SEARCH_PAUSE_MILLISECONDS);
    return () => clearTimeout(pauseTimer);
  }, [settledSearchText, hasSearchResults]);
  const isLoadingFirstCopy =
    helpQuery.data === undefined && helpQuery.isLoading;
  const isShowingBundledHelp =
    helpQuery.data === undefined && helpQuery.isError;

  function refresh() {
    setIsRefreshing(true);
    void helpQuery.refetch().finally(() => setIsRefreshing(false));
  }

  function openLandlordDesk() {
    analytics.track("lnd_help_contact_tapped", {
      channel: supportChannels.isChatEnabled ? "chat" : "whatsapp",
    });
    if (supportChannels.isChatEnabled) {
      destinations.openSupportChat();
      return;
    }
    Linking.openURL(whatsAppLink(supportChannels.whatsAppNumber)).catch(() =>
      showToast(copy.s146.whatsAppFailed),
    );
  }

  function callSupport() {
    analytics.track("lnd_help_contact_tapped", { channel: "call" });
    Linking.openURL(
      telephoneLink(contact.phone ?? supportChannels.fallbackPhone),
    ).catch(() => showToast(copy.s146.callFailed));
  }

  function renderQuestions() {
    if (isLoadingFirstCopy) {
      return (
        <SkeletonGroup accessibilityLabel={copy.s146.loading}>
          <SkeletonBlock height={12} width={140} />
          <SkeletonListCard rowCount={5} />
        </SkeletonGroup>
      );
    }
    return (
      <>
        <AppText variant="eyebrow" tone="secondary" accessibilityRole="header">
          {copy.s146.commonQuestions}
        </AppText>
        {shownArticles.length === 0 ? (
          <EmptyState
            variant="inline"
            title={copy.s146.noResults(searchText.trim())}
          />
        ) : (
          <ListCard accessibilityLabel={copy.s146.commonQuestions}>
            {shownArticles.map((article) => (
              <ListRow
                key={article.id}
                title={article.question}
                trailing={
                  <Icon
                    name="chevronRight"
                    size={theme.sizes.iconSmall}
                    color={theme.colors.textPlaceholder}
                  />
                }
                onPress={() => destinations.openHelpArticle(article.id)}
              />
            ))}
          </ListCard>
        )}
      </>
    );
  }

  return (
    <Screen isScrollable={false} contentStyle={fixedHeaderScreenStyle}>
      <HeaderBar
        title={copy.s146.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refresh}
            tintColor={theme.colors.accent}
          />
        }
      >
        {isShowingBundledHelp ? (
          <OfflineBanner
            message={
              toAppError(helpQuery.error).isNetworkError
                ? copy.s146.offlineBundled
                : copy.states.refreshFailed
            }
            retryLabel={copy.common.tryAgain}
            onRetryPress={() => void helpQuery.refetch()}
          />
        ) : (
          <StaleDataBanner
            error={helpQuery.error}
            dataUpdatedAt={helpQuery.dataUpdatedAt}
            onRetryPress={() => void helpQuery.refetch()}
          />
        )}
        <SearchField
          accessibilityLabel={copy.s146.searchPlaceholder}
          placeholder={copy.s146.searchPlaceholder}
          value={searchText}
          onChangeText={setSearchText}
        />
        <View style={styles.tiles}>
          <SupportTile
            tone="primary"
            icon="chat"
            title={copy.s146.landlordDesk}
            subtitle={copy.s146.chatReply(contact.chatReplyMinutes)}
            onPress={openLandlordDesk}
          />
          <SupportTile
            tone="surface"
            icon="call"
            title={copy.s146.callUs}
            subtitle={contact.callHours}
            onPress={callSupport}
          />
        </View>
        {renderQuestions()}
        <HelpFooterLinks
          separator={copy.s146.footerSeparator}
          links={[
            { label: copy.s146.footerTerms, onPress: destinations.openTerms },
            {
              label: copy.s146.footerPrivacy,
              onPress: destinations.openPrivacyPolicy,
            },
            {
              label: copy.s146.footerLicences,
              onPress: destinations.openLicences,
            },
          ]}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, gap: 16, paddingTop: 8, paddingBottom: 24 },
  tiles: { flexDirection: "row", gap: 12 },
});
