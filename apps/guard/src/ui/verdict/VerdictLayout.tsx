import { AppText, Icon, type IconName, useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import { type ReactNode, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/**
 * The parts every verdict screen is made of (75–83): a full-bleed coloured
 * screen, the verdict word with its icon, the white card with who the pass
 * is for, strips, tiles and the 64 px buttons. Colour is never the only
 * signal: each verdict has its own word and icon.
 */
export type VerdictTone = "allow" | "check" | "deny";

const TONE_BACKGROUND: Record<VerdictTone, string> = {
  allow: guardDarkColors.verdict.allowBackground,
  check: guardDarkColors.verdict.checkBackground,
  deny: guardDarkColors.verdict.denyBackground,
};

const HEADER_BUTTON_EDGE = 44;
const SCREEN_MARGIN = 20;
/** White at these strengths over the verdict colour, as on the artboards. */
const OVERLAY_SOFT = 0.16;
const OVERLAY_TEXT = 0.9;

export function verdictBackground(tone: VerdictTone): string {
  return TONE_BACKGROUND[tone];
}

interface VerdictScreenProps {
  tone: VerdictTone;
  /** X on 75–77, a back chevron on 78–82; both go back to the scanner. */
  closeIcon: "close" | "chevronLeft";
  closeLabel: string;
  onClose: () => void;
  /** "Verified offline · 0.2 s" */
  badge?: string;
  children: ReactNode;
  /** The buttons, pinned under the scrolling content. */
  footer?: ReactNode;
}

export function VerdictScreen({
  tone,
  closeIcon,
  closeLabel,
  onClose,
  badge,
  children,
  footer,
}: VerdictScreenProps) {
  const theme = useTheme();
  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: TONE_BACKGROUND[tone] }]}
    >
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          onPress={onClose}
          hitSlop={8}
          style={[styles.headerButton, { borderRadius: theme.radii.pill }]}
        >
          <Icon
            name={closeIcon}
            size={theme.sizes.iconSmall}
            color={guardDarkColors.text.primary}
          />
        </Pressable>
        {badge ? (
          <View style={[styles.badge, { borderRadius: theme.radii.pill }]}>
            <AppText variant="meta" weight="semiBold" style={styles.onTone}>
              {badge}
            </AppText>
          </View>
        ) : null}
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </SafeAreaView>
  );
}

interface VerdictHeroProps {
  /** `left` is the detailed layout of 75; `centred` the others. */
  layout: "left" | "centred";
  icon: ReactNode;
  /** Diameter of the icon circle: 56 on 75, 96 on 78–82, 112 on 76–77. */
  iconDiameter: number;
  /** White circle with the icon in the verdict colour (75), or a soft ring. */
  isIconSolid?: boolean;
  word: string;
  /** 56 on 75 and 78–82, 64 on 76–77. */
  wordSize?: number;
  reason: string;
}

export function VerdictHero({
  layout,
  icon,
  iconDiameter,
  isIconSolid = false,
  word,
  wordSize,
  reason,
}: VerdictHeroProps) {
  const theme = useTheme();
  const isCentred = layout === "centred";
  const fontSize = wordSize ?? theme.fontSizes.verdictWord;
  return (
    <View style={[styles.hero, isCentred ? styles.heroCentred : null]}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.heroIcon,
          {
            width: iconDiameter,
            height: iconDiameter,
            borderRadius: theme.radii.pill,
            backgroundColor: isIconSolid
              ? guardDarkColors.text.primary
              : `rgba(255, 255, 255, ${OVERLAY_SOFT})`,
          },
        ]}
      >
        {icon}
      </View>
      <AppText
        accessibilityRole="header"
        align={isCentred ? "center" : undefined}
        style={[
          styles.onTone,
          {
            fontFamily: theme.fonts.interface.extraBold,
            fontSize,
            lineHeight: fontSize * 1.05,
          },
        ]}
      >
        {word}
      </AppText>
      <AppText
        variant="bodyLarge"
        weight="semiBold"
        align={isCentred ? "center" : undefined}
        accessibilityLiveRegion="polite"
        style={[styles.onTone, { opacity: OVERLAY_TEXT }]}
      >
        {reason}
      </AppText>
    </View>
  );
}

export type StripTone = "amber" | "green" | "red";

const STRIP_BACKGROUND: Record<StripTone, string> = {
  amber: guardDarkColors.verdict.stripAmber,
  green: guardDarkColors.verdict.stripGreen,
  red: guardDarkColors.verdict.stripRed,
};

const STRIP_TEXT: Record<StripTone, string> = {
  amber: guardDarkColors.verdict.checkBackground,
  green: guardDarkColors.verdict.allowBackground,
  red: guardDarkColors.verdict.denyBackground,
};

interface NoteStripProps {
  tone: StripTone;
  text: string;
  icon?: IconName;
  /** Makes the strip a button (79: "Check the face against the photo"). */
  onPress?: () => void;
}

/** A tinted line inside the white card: a host note, an instruction, a warning. */
export function NoteStrip({ tone, text, icon, onPress }: NoteStripProps) {
  const theme = useTheme();
  const content = (
    <>
      {icon ? (
        <Icon
          name={icon}
          size={theme.sizes.iconSmall}
          color={STRIP_TEXT[tone]}
        />
      ) : null}
      <AppText
        variant="bodySmall"
        weight="semiBold"
        style={[styles.stripText, { color: STRIP_TEXT[tone] }]}
      >
        {text}
      </AppText>
    </>
  );
  const stripStyle = [
    styles.strip,
    {
      borderRadius: theme.radii.tile,
      backgroundColor: STRIP_BACKGROUND[tone],
    },
  ];
  return onPress ? (
    <Pressable accessibilityRole="button" onPress={onPress} style={stripStyle}>
      {content}
    </Pressable>
  ) : (
    <View style={stripStyle}>{content}</View>
  );
}

export interface CardTile {
  label: string;
  value: string;
}

export type AvatarTone = "green" | "amber" | "red" | "neutral";

const AVATAR_BACKGROUND: Record<AvatarTone, string> = {
  green: guardDarkColors.verdict.stripGreen,
  amber: guardDarkColors.verdict.stripAmber,
  red: guardDarkColors.verdict.stripRed,
  neutral: guardDarkColors.verdict.cardTile,
};

const AVATAR_TEXT: Record<AvatarTone, string> = {
  green: guardDarkColors.verdict.allowBackground,
  amber: guardDarkColors.verdict.checkBackground,
  red: guardDarkColors.verdict.denyBackground,
  neutral: guardDarkColors.verdict.cardText,
};

const CARD_AVATAR_EDGE = 48;
/** A photo is drawn larger than initials: the guard compares a face to it. */
const CARD_PHOTO_EDGE = 72;

interface VisitorCardProps {
  /** "Visitor details" (75), "Pass details" (78). */
  title?: string;
  /** Initials; left out when nothing certain is known about the visitor. */
  avatarText?: string;
  avatarTone?: AvatarTone;
  /** The photo on file (79); the initials show until it loads, or if it fails. */
  avatarImageUri?: string | null;
  name: string;
  line?: string;
  /** "482 913" at the right of the name row (75). */
  codeChip?: string;
  /** Label and value side by side, one per line (75). */
  rows?: readonly CardTile[];
  /** Two grey tiles side by side (76–82). */
  tiles?: readonly CardTile[];
  children?: ReactNode;
}

/** The white card that says who the pass is for. */
export function VisitorCard({
  title,
  avatarText,
  avatarTone = "green",
  avatarImageUri = null,
  name,
  line,
  codeChip,
  rows,
  tiles,
  children,
}: VisitorCardProps) {
  const theme = useTheme();
  const [hasImageFailed, setHasImageFailed] = useState(false);
  const hasImage = avatarImageUri !== null && !hasImageFailed;
  return (
    <View style={[styles.card, { borderRadius: theme.radii.card }]}>
      {title ? (
        <AppText
          variant="eyebrow"
          style={{ color: guardDarkColors.verdict.cardTextSecondary }}
        >
          {title}
        </AppText>
      ) : null}
      <View style={styles.identity}>
        {avatarText ? (
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              styles.avatar,
              {
                borderRadius: theme.radii.pill,
                backgroundColor: AVATAR_BACKGROUND[avatarTone],
              },
              hasImage ? styles.photo : null,
            ]}
          >
            <AppText weight="bold" style={{ color: AVATAR_TEXT[avatarTone] }}>
              {avatarText}
            </AppText>
            {hasImage ? (
              <Image
                accessibilityIgnoresInvertColors
                source={{ uri: avatarImageUri }}
                resizeMode="cover"
                onError={() => setHasImageFailed(true)}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
          </View>
        ) : null}
        <View style={styles.identityText}>
          <AppText
            variant="section"
            style={{ color: guardDarkColors.verdict.cardText }}
          >
            {name}
          </AppText>
          {line ? (
            <AppText
              variant="bodySmall"
              style={{ color: guardDarkColors.verdict.cardTextSecondary }}
            >
              {line}
            </AppText>
          ) : null}
        </View>
        {codeChip ? (
          <View
            style={[
              styles.codeChip,
              {
                borderRadius: theme.radii.small,
                backgroundColor: guardDarkColors.verdict.cardTile,
              },
            ]}
          >
            <AppText
              variant="bodySmall"
              style={{
                color: guardDarkColors.verdict.cardText,
                fontFamily: theme.fonts.numeric.semiBold,
                fontVariant: ["tabular-nums"],
              }}
            >
              {codeChip}
            </AppText>
          </View>
        ) : null}
      </View>
      {rows && rows.length > 0 ? (
        <View style={styles.rows}>
          {rows.map((row) => (
            <View key={row.label} style={styles.row}>
              <AppText
                variant="bodySmall"
                style={{ color: guardDarkColors.verdict.cardTextSecondary }}
              >
                {row.label}
              </AppText>
              <AppText
                variant="bodySmall"
                weight="semiBold"
                align="right"
                style={[
                  styles.rowValue,
                  { color: guardDarkColors.verdict.cardText },
                ]}
              >
                {row.value}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
      {tiles && tiles.length > 0 ? (
        <View style={styles.tiles}>
          {tiles.map((tile) => (
            <View
              key={tile.label}
              style={[
                styles.tile,
                {
                  borderRadius: theme.radii.tile,
                  backgroundColor: guardDarkColors.verdict.cardTile,
                },
              ]}
            >
              <AppText
                variant="meta"
                style={{ color: guardDarkColors.verdict.cardTextSecondary }}
              >
                {tile.label}
              </AppText>
              <AppText
                variant="bodySmall"
                weight="bold"
                style={{ color: guardDarkColors.verdict.cardText }}
              >
                {tile.value}
              </AppText>
            </View>
          ))}
        </View>
      ) : null}
      {children}
    </View>
  );
}

interface VerdictButtonProps {
  label: string;
  /** `primary` white, `outline` white border, `dark` the dark secondary of 81. */
  kind?: "primary" | "outline" | "dark";
  tone: VerdictTone;
  onPress: () => void;
  isLoading?: boolean;
  isDisabled?: boolean;
  /** 52 px instead of 64 for the lower button of a pair. */
  isCompact?: boolean;
}

/** The 64 px buttons of the verdict screens. */
export function VerdictButton({
  label,
  kind = "primary",
  tone,
  onPress,
  isLoading = false,
  isDisabled = false,
  isCompact = false,
}: VerdictButtonProps) {
  const theme = useTheme();
  const isInactive = isDisabled || isLoading;
  const textColor =
    kind === "primary" ? TONE_BACKGROUND[tone] : guardDarkColors.text.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isInactive, busy: isLoading }}
      disabled={isInactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: isCompact
            ? guardDarkSizes.button
            : guardDarkSizes.verdictButton,
          borderRadius: theme.radii.button,
          backgroundColor:
            kind === "primary"
              ? guardDarkColors.text.primary
              : kind === "dark"
                ? guardDarkColors.background.app
                : "transparent",
          borderWidth: kind === "outline" ? 2 : 0,
          borderColor: guardDarkColors.text.primary,
          opacity: isDisabled ? 0.5 : pressed ? 0.85 : 1,
        },
      ]}
    >
      {isLoading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <AppText
          variant="section"
          weight="bold"
          align="center"
          style={{ color: textColor }}
        >
          {label}
        </AppText>
      )}
    </Pressable>
  );
}

interface DoneBoxProps {
  text: string;
}

/** The confirmation that replaces the primary action once it is saved. */
export function DoneBox({ text }: DoneBoxProps) {
  const theme = useTheme();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.doneBox, { borderRadius: theme.radii.button }]}
    >
      <Icon
        name="check"
        size={theme.sizes.iconSmall}
        color={guardDarkColors.text.primary}
      />
      <AppText weight="semiBold" style={[styles.onTone, styles.stripText]}>
        {text}
      </AppText>
    </View>
  );
}

interface PillActionProps {
  label: string;
  icon?: IconName;
  onPress: () => void;
  /** Filled white when the value has been given ("KJA 221 HG"). */
  isFilled?: boolean;
}

/** The small pills under the card of 75: "Add photo", "Add plate". */
export function PillAction({
  label,
  icon,
  onPress,
  isFilled = false,
}: PillActionProps) {
  const theme = useTheme();
  const color = isFilled
    ? guardDarkColors.verdict.cardText
    : guardDarkColors.text.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.pill,
        {
          minHeight: guardDarkSizes.minimumHit,
          borderRadius: theme.radii.pill,
          backgroundColor: isFilled
            ? guardDarkColors.text.primary
            : `rgba(255, 255, 255, ${OVERLAY_SOFT})`,
        },
      ]}
    >
      {icon ? (
        <Icon name={icon} size={theme.sizes.iconSmall} color={color} />
      ) : null}
      <AppText variant="bodySmall" weight="semiBold" style={{ color }}>
        {label}
      </AppText>
    </Pressable>
  );
}

interface ActionTileProps {
  label: string;
  /** "Held", "KJA 221 HG": the second line once set. */
  value?: string;
  icon?: IconName;
  isOn?: boolean;
  onPress: () => void;
}

/** One half of a two-column row: "Hold ID" | "Plate", "Call resident" | "Report". */
export function ActionTile({
  label,
  value,
  icon,
  isOn = false,
  onPress,
}: ActionTileProps) {
  const theme = useTheme();
  const color = isOn
    ? guardDarkColors.verdict.cardText
    : guardDarkColors.text.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      accessibilityState={{ selected: isOn }}
      onPress={onPress}
      style={[
        styles.actionTile,
        {
          minHeight: guardDarkSizes.button,
          borderRadius: theme.radii.button,
          backgroundColor: isOn
            ? guardDarkColors.text.primary
            : `rgba(255, 255, 255, ${OVERLAY_SOFT})`,
        },
      ]}
    >
      {icon ? (
        <Icon name={icon} size={theme.sizes.iconSmall} color={color} />
      ) : null}
      <View>
        <AppText variant="bodySmall" weight="bold" style={{ color }}>
          {label}
        </AppText>
        {value ? (
          <AppText variant="meta" style={{ color }}>
            {value}
          </AppText>
        ) : null}
      </View>
    </Pressable>
  );
}

export const verdictStyles = StyleSheet.create({
  /** A row of two `ActionTile`s or `PillAction`s. */
  pair: { flexDirection: "row", gap: 10 },
});

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: SCREEN_MARGIN,
    paddingTop: 8,
    paddingBottom: 4,
  },
  headerButton: {
    width: HEADER_BUTTON_EDGE,
    height: HEADER_BUTTON_EDGE,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: `rgba(255, 255, 255, ${OVERLAY_SOFT})`,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: `rgba(255, 255, 255, ${OVERLAY_SOFT})`,
  },
  onTone: { color: guardDarkColors.text.primary },
  content: {
    paddingHorizontal: SCREEN_MARGIN,
    paddingTop: 12,
    paddingBottom: 16,
    gap: 16,
  },
  footer: {
    paddingHorizontal: SCREEN_MARGIN,
    paddingTop: 8,
    paddingBottom: 16,
    gap: 10,
  },
  hero: { gap: 8 },
  heroCentred: { alignItems: "center" },
  heroIcon: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  card: {
    padding: 16,
    gap: 12,
    backgroundColor: guardDarkColors.verdict.cardBackground,
  },
  identity: { flexDirection: "row", alignItems: "center", gap: 12 },
  identityText: { flex: 1, gap: 2 },
  avatar: {
    width: CARD_AVATAR_EDGE,
    height: CARD_AVATAR_EDGE,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  photo: { width: CARD_PHOTO_EDGE, height: CARD_PHOTO_EDGE },
  codeChip: { paddingHorizontal: 10, paddingVertical: 6 },
  rows: { gap: 8 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  rowValue: { flex: 1 },
  tiles: { flexDirection: "row", gap: 10 },
  tile: { flex: 1, padding: 12, gap: 2 },
  strip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  stripText: { flex: 1 },
  button: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  doneBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    backgroundColor: `rgba(255, 255, 255, ${OVERLAY_SOFT})`,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  actionTile: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
});
