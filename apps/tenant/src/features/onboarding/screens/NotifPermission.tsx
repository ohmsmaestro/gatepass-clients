// 12 · Allow notifications (NotifPermission.dc.html)
import {
  AppText,
  Button,
  Card,
  Icon,
  type IconName,
  ProgressSegments,
  Screen,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { analytics } from "../../../lib/analytics";
import { useOnboardingProgress } from "../../../app/onboardingProgress";
import { copy } from "../../../copy/en";
import { usePushPermissionRequest } from "@gatepass/mobile-shell/native";

const SAMPLE_NOTIFICATIONS: readonly {
  icon: IconName;
  title: string;
  body: string;
}[] = [
  {
    icon: "check",
    title: copy.notifPermission.sampleArrivalTitle,
    body: copy.notifPermission.sampleArrivalBody,
  },
  {
    icon: "gate",
    title: copy.notifPermission.sampleRequestTitle,
    body: copy.notifPermission.sampleRequestBody,
  },
];

/**
 * The primer before the system prompt. Whatever the answer, onboarding
 * carries on: to the invite review (13), the first-pass coach or Home.
 */
export function NotifPermission() {
  const theme = useTheme();
  const { isAsking, requestPushPermission } = usePushPermissionRequest();
  const { continueOnboarding } = useOnboardingProgress();

  async function handleAllowPress() {
    // The token is registered in the background when permission is given;
    // a failed prompt must not block set-up.
    const permissionAnswer = await requestPushPermission();
    analytics.track("push_permission_answered", {
      granted: permissionAnswer === "granted",
      source: "primer",
    });
    analytics.track("signup_step_completed", { step: "notifications" });
    continueOnboarding();
  }

  return (
    <Screen
      margin="flow"
      footer={
        <View style={styles.actions}>
          <Button
            label={copy.notifPermission.allow}
            leadingIcon={<Icon name="bell" color={theme.colors.actionText} />}
            isLoading={isAsking}
            onPress={() => void handleAllowPress()}
          />
          <Button
            label={copy.notifPermission.later}
            variant="link"
            disabled={isAsking}
            onPress={() => {
              analytics.track("push_permission_answered", {
                granted: false,
                source: "later",
              });
              continueOnboarding();
            }}
          />
        </View>
      }
    >
      <View style={styles.content}>
        <ProgressSegments
          filledCount={3}
          accessibilityLabel={copy.notifPermission.progressLabel}
        />
        <View style={styles.samples}>
          {SAMPLE_NOTIFICATIONS.map((sample) => (
            <Card key={sample.title} style={styles.sample}>
              <View
                style={[
                  styles.sampleIcon,
                  {
                    borderRadius: theme.radii.button,
                    backgroundColor: theme.colors.status.allow.background,
                  },
                ]}
              >
                <Icon name={sample.icon} color={theme.colors.accent} />
              </View>
              <View style={styles.sampleText}>
                <AppText weight="bold">{sample.title}</AppText>
                <AppText variant="bodySmall" tone="secondary">
                  {sample.body}
                </AppText>
              </View>
            </Card>
          ))}
        </View>
        <View style={styles.heading}>
          <AppText variant="flowHeading">
            {copy.notifPermission.heading}
          </AppText>
          <AppText tone="secondary">{copy.notifPermission.body}</AppText>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 28, paddingTop: 8 },
  samples: { gap: 12 },
  sample: { flexDirection: "row", alignItems: "center", gap: 12 },
  sampleIcon: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  sampleText: { flex: 1, gap: 2 },
  heading: { gap: 8 },
  actions: { gap: 4 },
});
