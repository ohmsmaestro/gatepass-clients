// 15 · Create your first pass (FirstRun.dc.html)
import {
  useDevicePreferencesStore,
  useSessionStore,
} from "@gatepass/mobile-shell";
import {
  AppText,
  Button,
  Icon,
  type IconName,
  Screen,
  ThemeProvider,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { analytics } from "../../../lib/analytics";
import { useOnboardingProgress } from "../../../app/onboardingProgress";
import { findRentedHome } from "../../../app/onboardingSteps";
import { copy } from "../../../copy/en";
import { usePendingNavigationStore } from "../../../state/pendingNavigation";
import { SamplePassCard } from "../components/SamplePassCard";

const PAGER_DOT_COUNT = 3;
const BULLETS: readonly { icon: IconName; label: string }[] = [
  { icon: "clock", label: copy.firstRun.bulletDefaults },
  { icon: "bell", label: copy.firstRun.bulletArrival },
];

/**
 * Shown once per account on this phone. Both ways out mark it seen; "Make a
 * real pass" also asks the main app to open the New pass sheet.
 */
export function FirstRun() {
  const user = useSessionStore((session) => session.user);
  const memberships = useSessionStore((session) => session.memberships);
  const { finishOnboarding } = useOnboardingProgress();
  const home = memberships ? findRentedHome(memberships) : undefined;

  async function leave(shouldOpenNewPass: boolean) {
    if (user) {
      await useDevicePreferencesStore.getState().markFirstRunSeen(user.id);
    }
    analytics.track("first_run_action", {
      action: shouldOpenNewPass ? "make_pass" : "skip",
    });
    if (shouldOpenNewPass) {
      usePendingNavigationStore.getState().requestNewPass();
    }
    finishOnboarding();
  }

  return (
    <Screen
      scheme="brand"
      margin="flow"
      footer={
        <Button
          label={copy.firstRun.makeRealPass}
          onPress={() => void leave(true)}
        />
      }
    >
      <View style={styles.topRow}>
        <PagerDots />
        <Button
          label={copy.firstRun.skip}
          variant="text"
          dimension="medium"
          isBlock={false}
          onPress={() => void leave(false)}
        />
      </View>
      <View style={styles.content}>
        <View style={styles.heading}>
          <AppText variant="eyebrow" tone="accent">
            {home
              ? copy.firstRun.eyebrow(home.unitLabel)
              : copy.firstRun.eyebrowNoUnit}
          </AppText>
          <AppText variant="largeTitle">{copy.firstRun.heading}</AppText>
          <AppText tone="secondary">{copy.firstRun.body}</AppText>
        </View>
        {/* The pass card is drawn light, as the guest sees it. */}
        <ThemeProvider scheme="light">
          <SamplePassCard
            guestName={
              user
                ? copy.firstRun.sampleName(user.firstName)
                : copy.firstRun.sampleNameNoName
            }
            homeLabel={
              home
                ? copy.firstRun.sampleHome(home.unitLabel, home.estateName)
                : undefined
            }
          />
        </ThemeProvider>
        <View style={styles.bullets}>
          {BULLETS.map((bullet) => (
            <BulletRow key={bullet.label} {...bullet} />
          ))}
        </View>
      </View>
    </Screen>
  );
}

/** Decorative: the coach has a single page. */
function PagerDots() {
  const theme = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.dots}
    >
      {Array.from({ length: PAGER_DOT_COUNT }, (_unused, dotPosition) => (
        <View
          key={dotPosition}
          style={[
            styles.dot,
            dotPosition === 0 ? styles.dotActive : null,
            {
              backgroundColor:
                dotPosition === 0 ? theme.colors.accent : theme.colors.border,
            },
          ]}
        />
      ))}
    </View>
  );
}

function BulletRow({ icon, label }: { icon: IconName; label: string }) {
  const theme = useTheme();
  return (
    <View style={styles.bullet}>
      <Icon
        name={icon}
        size={theme.sizes.iconSmall}
        color={theme.colors.accent}
      />
      <AppText variant="bodySmall" style={styles.bulletText}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dots: { flexDirection: "row", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotActive: { width: 18 },
  content: { gap: 24, paddingTop: 16, paddingBottom: 16 },
  heading: { gap: 8 },
  bullets: { gap: 12 },
  bullet: { flexDirection: "row", alignItems: "center", gap: 10 },
  bulletText: { flex: 1 },
});
