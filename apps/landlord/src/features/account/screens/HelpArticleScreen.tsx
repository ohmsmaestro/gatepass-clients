// Not designed · Help article (TICKETS LND-227)
import {
  AppText,
  Button,
  Card,
  ErrorState,
  HeaderBar,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  TextLink,
  useToast,
} from "@gatepass/mobile-ui";
import { Linking, StyleSheet, View } from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import { useLandlordRoute } from "../../../navigation/types";
import { copy } from "../../../shared/copy/en";
import { useHelp } from "../hooks/useHelpArticles";
import {
  answerParagraphs,
  findHelpArticle,
  helpArticlesFrom,
} from "../model/helpArticles";

/**
 * One common question of 146 with its answer and "Still stuck? Chat with
 * us" (→ support chat). An article whose text only the website has gets a
 * button that opens it there. Back → 146.
 */
export function HelpArticleScreen() {
  const route = useLandlordRoute<"HelpArticle">();
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openHelp);
  const showToast = useToast();
  const helpQuery = useHelp();
  // Optional chaining: in design preview the route can be opened bare.
  const articleId = route.params?.articleId ?? "";
  const article = findHelpArticle(helpArticlesFrom(helpQuery.data), articleId);
  const articleUrl = article?.url ?? null;

  function renderContent() {
    if (article === null) {
      if (helpQuery.isLoading) {
        return (
          <SkeletonGroup accessibilityLabel={copy.helpArticle.loading}>
            <SkeletonBlock height={28} width="80%" />
            <SkeletonBlock height={180} shape="card" />
          </SkeletonGroup>
        );
      }
      return <ErrorState title={copy.states.notFound} />;
    }
    return (
      <>
        <AppText variant="heading" accessibilityRole="header">
          {article.question}
        </AppText>
        {article.answer !== null ? (
          <Card>
            <View style={styles.paragraphs}>
              {answerParagraphs(article.answer).map(
                (paragraph, paragraphPosition) => (
                  <AppText key={paragraphPosition} tone="secondary" selectable>
                    {paragraph}
                  </AppText>
                ),
              )}
            </View>
          </Card>
        ) : null}
        {article.answer === null && articleUrl !== null ? (
          <Button
            variant="secondary"
            dimension="medium"
            label={copy.helpArticle.readOnWebsite}
            onPress={() => {
              Linking.openURL(articleUrl).catch(() =>
                showToast(copy.s146.linkFailed),
              );
            }}
          />
        ) : null}
        <TextLink
          leadingText={copy.helpArticle.stillStuck}
          label={copy.helpArticle.chatWithUs}
          onPress={() => destinations.openSupportChat()}
        />
      </>
    );
  }

  return (
    <Screen>
      <HeaderBar
        title={copy.s146.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      <View style={styles.content}>{renderContent()}</View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingTop: 8 },
  paragraphs: { gap: 12 },
});
