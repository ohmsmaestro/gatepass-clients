// 07 · Join with an invite (SignUpRole.dc.html)
import { formatInviteCode } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  Button,
  Card,
  HeaderBar,
  Icon,
  Screen,
  TextField,
  TextLink,
  useTheme,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { analytics } from "../../../lib/analytics";
import { environment } from "../../../app/env";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { openInstalledApp } from "../../../lib/externalLinks";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { useSignupFlowStore } from "../../../state/signupFlow";
import { InviteChain } from "../components/InviteChain";
import { InviteResultCard } from "../components/InviteResultCard";
import { useAcceptInvite } from "../hooks/useAcceptInvite";
import { useInvitePreview } from "../hooks/useInvitePreview";
import {
  type InviteCodeFormInput,
  inviteCodeFormSchema,
  isResidentInvite,
} from "../model/inviteLookup";

/** `PLM-4K7Q`: three letters, the hyphen and four characters. */
const INVITE_CODE_DISPLAY_LENGTH = 8;
const ESTATE_REGISTRATION_PATH = "/estates";

export function SignUpRole() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"JoinInvite">();
  const isSignedIn = useSessionStore(
    (session) =>
      session.status === "signedIn" || session.status === "onboarding",
  );
  const acceptInvite = useAcceptInvite();
  const [acceptMessage, setAcceptMessage] = useState<string | undefined>();

  const { control } = useForm<InviteCodeFormInput>({
    resolver: zodResolver(inviteCodeFormSchema),
    mode: "onChange",
    // The invite link `gatepass.ng/i/{code}` arrives with the code filled in.
    defaultValues: { inviteCode: formatInviteCode(route.params?.code ?? "") },
  });
  const inviteCode = useWatch({ control, name: "inviteCode" });
  const lookup = useInvitePreview(inviteCode);
  const foundInvite = lookup.kind === "found" ? lookup.invite : null;
  const hasLinkedCode = route.params?.code !== undefined;
  const lookupKind = lookup.kind;
  const foundInviteType = foundInvite?.type;
  useEffect(() => {
    const result =
      lookupKind === "found"
        ? "found"
        : lookupKind === "notFound"
          ? "not_found"
          : lookupKind === "expired"
            ? "expired"
            : lookupKind === "alreadyUsed"
              ? "used"
              : null;
    if (result !== null) {
      analytics.track("invite_code_checked", {
        result,
        source: hasLinkedCode ? "link" : "typed",
        invite_type: foundInviteType,
      });
    }
  }, [lookupKind, foundInviteType, hasLinkedCode]);

  function handleAcceptPress() {
    if (foundInvite === null) {
      return;
    }
    setAcceptMessage(undefined);
    if (!isResidentInvite(foundInvite)) {
      // Landlord and caretaker invites are accepted in the landlord app.
      void openInstalledApp(
        `${environment.landlordAppUrl}i/${inviteCode}`,
      ).then((wasOpened) => {
        if (!wasOpened) {
          setAcceptMessage(copy.joinInvite.landlordInvite);
        }
      });
      return;
    }
    if (!isSignedIn) {
      useSignupFlowStore.getState().acceptInvite(inviteCode, foundInvite);
      navigation.navigate("SignupPhone");
      return;
    }
    // A signed-in user joining another home.
    acceptInvite.mutate(inviteCode, {
      onSuccess({ inviteId }) {
        if (inviteId) {
          navigation.navigate("InviteReview", { inviteId });
        } else {
          navigation.goBack();
        }
      },
      onError(thrownValue) {
        const error = toAppError(thrownValue);
        setAcceptMessage(
          error.code === "INVITE_PHONE_MISMATCH"
            ? copy.joinInvite.phoneMismatch
            : error.code === "INVITE_EXPIRED"
              ? copy.joinInvite.expiredNoName
              : generalErrorMessage(error),
        );
      },
    });
  }

  return (
    <Screen
      margin="flow"
      footer={
        <Button
          label={copy.joinInvite.accept}
          disabled={foundInvite === null}
          isLoading={acceptInvite.isPending}
          onPress={handleAcceptPress}
        />
      }
    >
      <HeaderBar
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.canGoBack() ? navigation.goBack : undefined}
      />
      <View style={styles.content}>
        <View style={styles.heading}>
          <AppText variant="flowHeading">{copy.joinInvite.heading}</AppText>
          <AppText tone="secondary">{copy.joinInvite.body}</AppText>
        </View>
        <Controller
          control={control}
          name="inviteCode"
          render={({ field }) => (
            <TextField
              label={copy.joinInvite.codeLabel}
              value={field.value}
              onChangeText={(enteredCode) => {
                setAcceptMessage(undefined);
                // Upper-cases and inserts the hyphen as the code is typed.
                field.onChange(formatInviteCode(enteredCode));
              }}
              onBlur={field.onBlur}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={INVITE_CODE_DISPLAY_LENGTH}
              editable={!acceptInvite.isPending}
              error={
                lookup.kind === "notFound"
                  ? copy.joinInvite.notFound
                  : undefined
              }
              style={{
                fontFamily: theme.fonts.numeric.semiBold,
                letterSpacing: 1,
              }}
              trailingSlot={
                lookup.kind === "lookingUp" ? (
                  <ActivityIndicator
                    accessibilityLabel={copy.joinInvite.lookingUp}
                    color={theme.colors.accent}
                  />
                ) : null
              }
            />
          )}
        />
        <InviteResultCard
          lookup={lookup}
          onSignInPress={() => navigation.navigate("SignIn")}
        />
        {acceptMessage ? (
          <Banner tone="check" announce="alert" message={acceptMessage} />
        ) : null}
        <View style={styles.section}>
          <AppText variant="eyebrow" tone="secondary">
            {copy.joinInvite.howJoiningWorks}
          </AppText>
          <InviteChain />
        </View>
        {isSignedIn ? null : (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`${copy.joinInvite.noInviteYet} ${copy.joinInvite.noInviteYetDetail}`}
            onPress={() => navigation.navigate("NoInvite")}
          >
            <Card style={styles.linkCard}>
              <View style={styles.linkCardText}>
                <AppText weight="bold">{copy.joinInvite.noInviteYet}</AppText>
                <AppText variant="label" weight="regular" tone="secondary">
                  {copy.joinInvite.noInviteYetDetail}
                </AppText>
              </View>
              <Icon name="chevronRight" color={theme.colors.textSecondary} />
            </Card>
          </Pressable>
        )}
        <View>
          <TextLink
            leadingText={copy.joinInvite.runAnEstate}
            label={copy.joinInvite.registerYourEstate}
            onPress={() =>
              void WebBrowser.openBrowserAsync(
                `${environment.publicWebUrl}${ESTATE_REGISTRATION_PATH}`,
              )
            }
          />
          <AppText variant="bodySmall" tone="secondary" align="center">
            {copy.joinInvite.securityGuard}
          </AppText>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingBottom: 16 },
  heading: { gap: 6 },
  section: { gap: 10 },
  linkCard: { flexDirection: "row", alignItems: "center", gap: 12 },
  linkCardText: { flex: 1, gap: 2 },
});
