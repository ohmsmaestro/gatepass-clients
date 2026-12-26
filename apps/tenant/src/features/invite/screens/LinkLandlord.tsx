// 08 · No invite yet? (LinkLandlord.dc.html)
import { accentColors } from "@gatepass/tokens";
import { normalizeNigerianPhone } from "@gatepass/core";
import {
  AppText,
  Button,
  Card,
  HeaderBar,
  Screen,
  SegmentedControl,
  TextField,
  useTheme,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import { analytics } from "../../../lib/analytics";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { sendWhatsAppMessage } from "../../../lib/externalLinks";
import {
  type InviteRequestFormValues,
  inviteRequestFormSchema,
} from "../model/inviteLookup";

type RequesterRole = "tenant" | "landlord";

const ROLE_OPTIONS = [
  { value: "tenant", label: copy.noInvite.roleTenant },
  { value: "landlord", label: copy.noInvite.roleLandlord },
] as const;

const ROLE_CONTENT: Record<
  RequesterRole,
  { title: string; body: string; message: string }
> = {
  tenant: {
    title: copy.noInvite.tenantCardTitle,
    body: copy.noInvite.tenantCardBody,
    message: copy.noInvite.tenantMessage,
  },
  landlord: {
    title: copy.noInvite.landlordCardTitle,
    body: copy.noInvite.landlordCardBody,
    message: copy.noInvite.landlordMessage,
  },
};

/**
 * Nothing is sent to the platform and nothing is stored (D-09): the screen
 * only writes a message the person sends from their own WhatsApp.
 */
export function LinkLandlord() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const [role, setRole] = useState<RequesterRole>("tenant");
  const [isSending, setIsSending] = useState(false);
  const { control, handleSubmit } = useForm<InviteRequestFormValues>({
    resolver: zodResolver(inviteRequestFormSchema),
    mode: "onBlur",
    defaultValues: { theirPhone: "" },
  });
  const roleContent = ROLE_CONTENT[role];

  const send = handleSubmit(async ({ theirPhone }) => {
    const recipientPhone = normalizeNigerianPhone(theirPhone) ?? undefined;
    setIsSending(true);
    const wasShown = await sendWhatsAppMessage(
      roleContent.message,
      recipientPhone,
    );
    setIsSending(false);
    if (wasShown) {
      analytics.track("invite_request_shared", {
        role,
        had_phone: recipientPhone !== undefined,
      });
      navigation.navigate("InviteRequestSent", {
        sentToPhone: recipientPhone,
      });
    }
  });

  return (
    <Screen
      margin="flow"
      footer={
        <Button
          label={copy.noInvite.send}
          isLoading={isSending}
          onPress={() => void send()}
        />
      }
    >
      <HeaderBar
        title={copy.noInvite.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.goBack}
      />
      <View style={styles.content}>
        <AppText tone="secondary">{copy.noInvite.body}</AppText>
        <View style={styles.section}>
          <AppText variant="eyebrow" tone="secondary">
            {copy.noInvite.roleEyebrow}
          </AppText>
          <SegmentedControl<RequesterRole>
            accessibilityLabel={copy.noInvite.roleEyebrow}
            options={ROLE_OPTIONS}
            value={role}
            onChangeValue={setRole}
          />
        </View>
        <Card style={styles.card}>
          <AppText variant="section">{roleContent.title}</AppText>
          <AppText variant="bodySmall" tone="secondary">
            {roleContent.body}
          </AppText>
          <View
            accessible
            accessibilityLabel={`${copy.noInvite.messageLabel}: ${roleContent.message}`}
            style={[
              styles.bubble,
              {
                borderRadius: theme.radii.button,
                backgroundColor: theme.colors.status.allow.background,
                borderLeftColor: accentColors.whatsApp,
              },
            ]}
          >
            <AppText variant="bodySmall">{roleContent.message}</AppText>
          </View>
        </Card>
        <Controller
          control={control}
          name="theirPhone"
          render={({ field, fieldState }) => (
            <TextField
              label={copy.noInvite.theirPhoneLabel}
              placeholder={copy.noInvite.theirPhonePlaceholder}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              keyboardType="phone-pad"
              inputMode="tel"
              autoComplete="off"
              editable={!isSending}
              error={fieldState.error ? copy.common.phoneInvalid : undefined}
            />
          )}
        />
        <AppText variant="bodySmall" tone="secondary">
          {copy.noInvite.helper}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingBottom: 16 },
  section: { gap: 10 },
  card: { gap: 10 },
  bubble: { padding: 14, borderLeftWidth: 3 },
});
