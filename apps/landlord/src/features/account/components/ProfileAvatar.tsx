import { AppText, initialsOf } from "@gatepass/mobile-ui";
import { coreColors } from "@gatepass/tokens";
import type { ReactNode } from "react";
import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";
import { THUMBNAIL_CACHE_POLICY } from "../../../shared/uploads/thumbnailCache";

interface ProfileAvatarProps {
  /** "Emeka Okafor": gives the initials "EO" when there is no photo. */
  fullName: string;
  /** The profile photo: a read URL from the platform, or a file on the phone. */
  photoUri?: string | null;
  /** 56 pt on the profile card of 137, 64 pt on 140 and 149. */
  edgeLength: number;
  /** Drawn over the lower right corner: the red sign-out badge of 149. */
  badge?: ReactNode;
}

/**
 * The account's own avatar: the photo, or lime initials on a dark green
 * circle. Hidden from screen readers; the name beside it is read.
 */
export function ProfileAvatar({
  fullName,
  photoUri,
  edgeLength,
  badge,
}: ProfileAvatarProps) {
  const circleStyle = {
    width: edgeLength,
    height: edgeLength,
    borderRadius: edgeLength / 2,
    backgroundColor: coreColors.nightGreen,
  };
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: edgeLength, height: edgeLength }}
    >
      {photoUri ? (
        <Image
          source={{ uri: photoUri }}
          cachePolicy={THUMBNAIL_CACHE_POLICY}
          contentFit="cover"
          style={circleStyle}
        />
      ) : (
        <View style={[styles.initials, circleStyle]}>
          <AppText
            variant={edgeLength >= 64 ? "section" : "bodyLarge"}
            weight="bold"
            style={{ color: coreColors.lime }}
          >
            {initialsOf(fullName)}
          </AppText>
        </View>
      )}
      {badge ? <View style={styles.badge}>{badge}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  initials: { alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", right: -4, bottom: -4 },
});
