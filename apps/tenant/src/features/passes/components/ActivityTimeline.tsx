import { AppText, Card, Icon, useTheme } from "@gatepass/mobile-ui";
import { useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import type { ActivityRow, GatePhoto } from "../model/passActivity";

interface ActivityTimelineProps {
  rows: readonly ActivityRow[];
  gatePhoto: GatePhoto | null;
  /** The photo's short-lived read URL (`GET /tenant/files/{id}`), once known. */
  gatePhotoUrl?: string;
}

const DOT_EDGE = 10;
const PHOTO_EDGE = 56;

/**
 * "Activity" of 22, newest first: a coloured dot, what happened, who or
 * what followed, and the time. The gate photo row sits under the list.
 */
export function ActivityTimeline({
  rows,
  gatePhoto,
  gatePhotoUrl,
}: ActivityTimelineProps) {
  const theme = useTheme();
  /** The URL that failed to load: the placeholder is drawn for it. */
  const [failedPhotoUrl, setFailedPhotoUrl] = useState<string | null>(null);
  const shownPhotoUrl =
    gatePhotoUrl !== undefined && gatePhotoUrl !== failedPhotoUrl
      ? gatePhotoUrl
      : undefined;
  const dotColors: Record<ActivityRow["tone"], string> = {
    allow: theme.colors.status.allow.solid,
    check: theme.colors.status.check.solid,
    deny: theme.colors.status.deny.solid,
    neutral: theme.colors.status.neutral.border,
  };
  return (
    <Card style={styles.card}>
      <View accessibilityLabel={copy.passes.detail.activityLabel} style={styles.rows}>
        {rows.map((row) => (
          <View key={row.key} accessible style={styles.row}>
            <View
              style={[styles.dot, { backgroundColor: dotColors[row.tone] }]}
            />
            <View style={styles.words}>
              <AppText variant="bodySmall" weight="bold">
                {row.title}
              </AppText>
              {row.detail ? (
                <AppText variant="meta" tone="secondary">
                  {row.detail}
                </AppText>
              ) : null}
            </View>
            <AppText variant="meta" tone="secondary">
              {row.timeLabel}
            </AppText>
          </View>
        ))}
      </View>
      {gatePhoto ? (
        <View style={[styles.photoRow, { borderTopColor: theme.colors.hairline }]}>
          {/* The photo while its read URL is known and loads; the
              placeholder until then and when the photo is gone. */}
          {shownPhotoUrl !== undefined ? (
            <Image
              accessibilityLabel={copy.passes.detail.photoPlaceholder}
              source={{ uri: shownPhotoUrl }}
              resizeMode="cover"
              onError={() => setFailedPhotoUrl(shownPhotoUrl)}
              style={[
                styles.photo,
                {
                  borderRadius: theme.radii.tile,
                  borderColor: theme.colors.border,
                },
              ]}
            />
          ) : (
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={copy.passes.detail.photoPlaceholder}
            style={[
              styles.photo,
              {
                borderRadius: theme.radii.tile,
                backgroundColor: theme.colors.surfaceAlternate,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <Icon name="image" size={22} color={theme.colors.textSecondary} />
          </View>
          )}
          <AppText variant="meta" tone="secondary" style={styles.photoNote}>
            {gatePhoto.guardName
              ? copy.passes.detail.photoNote(
                  gatePhoto.gateName,
                  gatePhoto.guardName,
                )
              : copy.passes.detail.photoNoteNoGuard(gatePhoto.gateName)}
          </AppText>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14 },
  rows: { gap: 14 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  dot: {
    width: DOT_EDGE,
    height: DOT_EDGE,
    borderRadius: DOT_EDGE / 2,
    marginTop: 5,
  },
  words: { flex: 1, gap: 1 },
  photoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  photo: {
    width: PHOTO_EDGE,
    height: PHOTO_EDGE,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  photoNote: { flex: 1 },
});
