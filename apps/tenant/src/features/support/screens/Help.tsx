// 64 · Help & support (Help.dc.html)
import {
  AppText,
  Card,
  HeaderBar,
  Icon,
  type IconName,
  ListCard,
  ListRow,
  Screen,
  SearchField,
  SkeletonGroup,
  SkeletonListCard,
  TextLink,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { analytics } from "../../../lib/analytics";
import { useIsOnline } from "../../../lib/connectivity";
import { openInstalledApp } from "../../../lib/externalLinks";
import { useHelp } from "../hooks/useHelp";
import { filterQuestions, helpQuestions } from "../model/helpView";

interface ContactTileProps {
  iconName: IconName;
  title: string;
  detail: string;
  /** The reply-time line of the chat tile is green. */
  detailTone: "allow" | "secondary";
  isDisabled?: boolean;
  onPress: () => void;
}

function ContactTile({
  iconName,
  title,
  detail,
  detailTone,
  isDisabled = false,
  onPress,
}: ContactTileProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        {
          opacity: isDisabled ? 0.5 : 1,
          transform: [{ scale: pressed ? theme.motion.pressScale : 1 }],
        },
      ]}
    >
      <Card>
        <View style={styles.tileContent}>
          <Icon name={iconName} size={24} color={theme.colors.accent} />
          <AppText variant="body" weight="semiBold">
            {title}
          </AppText>
          <AppText variant="meta" tone={detailTone}>
            {detail}
          </AppText>
        </View>
      </Card>
    </Pressable>
  );
}

/**
 * Help: search over the common questions, the two ways to reach support
 * and the legal links. A question opens the chat with the question as a
 * draft. The questions and the contact details are cached, so the screen
 * works offline with the chat tile off.
 */
export function Help() {
  const navigation = useTenantNavigation();
  const theme = useTheme();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const helpQuery = useHelp();
  const [searchText, setSearchText] = useState("");

  const helpCopy = copy.support.help;
  const contact = helpQuery.data?.contact;
  // First load with a connection: a skeleton, not the stand-in questions.
  // Offline or after a failure the design's five questions are the fallback.
  const isLoadingQuestions =
    helpQuery.data === undefined && helpQuery.isLoading && isOnline;
  const matchingQuestions = filterQuestions(
    helpQuestions(helpQuery.data),
    searchText,
  );

  function call() {
    if (!contact?.phone) {
      return;
    }
    analytics.track("support_call_tapped");
    void openInstalledApp(`tel:${contact.phone}`).then((isOpened) => {
      if (!isOpened) {
        showToast(helpCopy.callFailed);
      }
    });
  }

  return (
    <Screen>
      <HeaderBar title={helpCopy.title} onBackPress={() => navigation.goBack()} />
      <View style={styles.body}>
        <SearchField
          accessibilityLabel={helpCopy.searchPlaceholder}
          placeholder={helpCopy.searchPlaceholder}
          value={searchText}
          onChangeText={setSearchText}
          autoCorrect={false}
          returnKeyType="search"
        />
        <View style={styles.tiles}>
          <ContactTile
            iconName="chat"
            title={helpCopy.chatTitle}
            detail={
              isOnline
                ? helpCopy.chatDetail(contact?.chatReplyMinutes ?? 3)
                : helpCopy.chatDetailOffline
            }
            detailTone={isOnline ? "allow" : "secondary"}
            isDisabled={!isOnline}
            onPress={() => navigation.navigate("SupportChat")}
          />
          <ContactTile
            iconName="call"
            title={helpCopy.callTitle}
            detail={contact?.callHours ?? helpCopy.callDetailFallback}
            detailTone="secondary"
            // The number comes from the platform; without it there is nothing to dial.
            isDisabled={!contact?.phone}
            onPress={call}
          />
        </View>
        <View style={styles.questions}>
          <AppText variant="eyebrow" tone="secondary">
            {helpCopy.questionsHeading}
          </AppText>
          {isLoadingQuestions ? (
            <SkeletonGroup accessibilityLabel={helpCopy.loadingLabel}>
              <SkeletonListCard rowCount={5} />
            </SkeletonGroup>
          ) : matchingQuestions.length > 0 ? (
            <ListCard accessibilityLabel={helpCopy.questionsLabel}>
              {matchingQuestions.map((question) => (
                <ListRow
                  key={question}
                  title={question}
                  trailing={
                    <Icon
                      name="chevronRight"
                      size={18}
                      color={theme.colors.textPlaceholder}
                    />
                  }
                  onPress={() => {
                    // The questions carry no id: the place in the list names one.
                    analytics.track("help_question_opened", {
                      question_id: String(
                        helpQuestions(helpQuery.data).indexOf(question),
                      ),
                    });
                    navigation.navigate("SupportChat", { draft: question });
                  }}
                />
              ))}
            </ListCard>
          ) : (
            <TextLink
              leadingText={helpCopy.noResultsLead}
              label={helpCopy.noResultsLink}
              align="left"
              disabled={!isOnline}
              onPress={() =>
                navigation.navigate("SupportChat", {
                  draft: searchText.trim(),
                })
              }
            />
          )}
        </View>
        <View style={styles.footer}>
          <TextLink
            label={helpCopy.footerTerms}
            variant="meta"
            onPress={() => navigation.navigate("LegalDocument", { type: "TERMS" })}
          />
          <AppText variant="meta" tone="secondary">
            {helpCopy.footerSeparator}
          </AppText>
          <TextLink
            label={helpCopy.footerPrivacy}
            variant="meta"
            onPress={() =>
              navigation.navigate("LegalDocument", { type: "PRIVACY" })
            }
          />
          <AppText variant="meta" tone="secondary">
            {helpCopy.footerSeparator}
          </AppText>
          <TextLink
            label={helpCopy.footerLicences}
            variant="meta"
            onPress={() =>
              navigation.navigate("LegalDocument", { type: "LICENCES" })
            }
          />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 20, paddingBottom: 24 },
  tiles: { flexDirection: "row", gap: 12 },
  tile: { flex: 1 },
  tileContent: { gap: 6 },
  questions: { gap: 10 },
  footer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    flexWrap: "wrap",
  },
});
