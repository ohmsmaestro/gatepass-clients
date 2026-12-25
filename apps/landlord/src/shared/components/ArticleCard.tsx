import { AppText, Card } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";

export interface ArticleSection {
  title: string;
  /** Paragraphs are separated by a blank line. */
  body: string;
}

interface ArticleCardProps {
  /** Words before the first numbered section, if the article has any. */
  introduction?: string;
  /** Numbered in the order given: "1. What we collect". */
  sections: readonly ArticleSection[];
  /** Names the article for screen readers. */
  accessibilityLabel?: string;
}

/**
 * White card holding an article as numbered sections: bold "1. Title" over
 * grey body text (147 · Privacy policy, 148 · Terms & conditions).
 */
export function ArticleCard({
  introduction,
  sections,
  accessibilityLabel,
}: ArticleCardProps) {
  return (
    <Card>
      <View accessibilityLabel={accessibilityLabel} style={styles.sections}>
        {introduction ? (
          <AppText variant="bodySmall" tone="secondary" selectable>
            {introduction}
          </AppText>
        ) : null}
        {sections.map((section, sectionPosition) => (
          <View key={`${sectionPosition}-${section.title}`} style={styles.one}>
            <AppText variant="body" weight="bold" accessibilityRole="header">
              {`${sectionPosition + 1}. ${section.title}`}
            </AppText>
            {section.body ? (
              <AppText variant="bodySmall" tone="secondary" selectable>
                {section.body}
              </AppText>
            ) : null}
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  sections: { gap: 20 },
  one: { gap: 6 },
});
