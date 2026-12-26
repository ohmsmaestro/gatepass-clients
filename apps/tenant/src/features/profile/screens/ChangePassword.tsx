// 53 · Change password (ChangePassword.dc.html)
import { type AppError } from "@gatepass/api-client";
import { checkMobilePassword } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  Button,
  Card,
  ConfirmSheet,
  HeaderBar,
  PasswordField,
  Screen,
  StrengthMeter,
  TextLink,
  ToggleRow,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { isStepUpCancelled } from "../../../lib/stepUp";
import { passwordRefusalMessage, useSignOut } from "../../auth/shared";
import { useChangePassword } from "../hooks/useSecurityPasswordChange";
import { passwordStrength } from "../model/securityPasswordStrength";

/**
 * Change the account password. "Update password" is enabled once the new
 * password passes the policy and both entries match; the app PIN is asked
 * for in the sheet "Confirm it’s you" before anything is saved, and
 * closing that sheet leaves the form as it was.
 */
export function ChangePassword() {
  const navigation = useTenantNavigation();
  const isOnline = useIsOnline();
  const phone = useSessionStore((session) => session.user?.phone ?? "");
  const changePassword = useChangePassword();
  const signOut = useSignOut();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [signOutOtherDevices, setSignOutOtherDevices] = useState(true);
  const [hasLeftConfirm, setLeftConfirm] = useState(false);
  const [serverError, setServerError] = useState<AppError | null>(null);
  const [isForgotSheetOpen, setForgotSheetOpen] = useState(false);

  const strength = passwordStrength(newPassword);
  const isPolicyMet = checkMobilePassword(newPassword, phone).isValid;
  const isMatching = newPassword === confirmPassword;
  const canSubmit =
    currentPassword.length > 0 && isPolicyMet && isMatching && isOnline;

  const currentPasswordError =
    serverError?.code === "AUTH_INVALID_CREDENTIALS"
      ? copy.security.changePassword.wrongCurrentPassword
      : undefined;
  const newPasswordError =
    serverError?.code === "PASSWORD_POLICY"
      ? passwordRefusalMessage(serverError)
      : serverError?.code === "PASSWORD_REUSED"
        ? copy.security.changePassword.reused
        : (serverError?.fieldMessage("newPassword") ?? undefined);
  const confirmError =
    confirmPassword.length > 0 && !isMatching && hasLeftConfirm
      ? copy.security.changePassword.mismatch
      : undefined;
  const formError =
    serverError !== null &&
    currentPasswordError === undefined &&
    newPasswordError === undefined
      ? generalErrorMessage(serverError)
      : undefined;

  function submit() {
    setServerError(null);
    changePassword.mutate(
      { currentPassword, newPassword, signOutOtherDevices },
      {
        onSuccess(result) {
          // The passwords are not kept once the change is saved.
          setCurrentPassword("");
          setNewPassword("");
          setConfirmPassword("");
          navigation.replace("PasswordChanged", result);
        },
        onError(thrownValue) {
          if (!isStepUpCancelled(thrownValue)) {
            setServerError(toAppError(thrownValue));
          }
        },
      },
    );
  }

  return (
    <Screen
      footer={
        <Button
          label={copy.security.changePassword.submit}
          disabled={!canSubmit}
          isLoading={changePassword.isPending}
          onPress={submit}
        />
      }
    >
      <HeaderBar
        title={copy.security.changePassword.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={() => navigation.goBack()}
      />
      <View style={styles.body}>
        <AppText tone="secondary">{copy.security.changePassword.intro}</AppText>
        <View style={styles.field}>
          <PasswordField
            label={copy.security.changePassword.currentPassword}
            purpose="current"
            value={currentPassword}
            onChangeText={(enteredPassword) => {
              setCurrentPassword(enteredPassword);
              if (serverError?.code === "AUTH_INVALID_CREDENTIALS") {
                setServerError(null);
              }
            }}
            error={currentPasswordError}
            showPasswordLabel={copy.common.showPassword}
            hidePasswordLabel={copy.common.hidePassword}
          />
          <TextLink
            label={copy.security.changePassword.forgotIt}
            variant="bodySmall"
            align="right"
            onPress={() => setForgotSheetOpen(true)}
          />
        </View>
        <View style={styles.field}>
          <PasswordField
            label={copy.security.changePassword.newPassword}
            purpose="new"
            value={newPassword}
            onChangeText={(enteredPassword) => {
              setNewPassword(enteredPassword);
              if (
                serverError?.code === "PASSWORD_POLICY" ||
                serverError?.code === "PASSWORD_REUSED" ||
                serverError?.code === "VALIDATION_FAILED"
              ) {
                setServerError(null);
              }
            }}
            error={newPasswordError}
            showPasswordLabel={copy.common.showPassword}
            hidePasswordLabel={copy.common.hidePassword}
          />
          <StrengthMeter
            filledCount={strength.filledCount}
            label={
              strength.level
                ? copy.security.changePassword.strength[strength.level]
                : undefined
            }
            accessibilityLabel={copy.security.changePassword.strengthLabel}
          />
        </View>
        <PasswordField
          label={copy.security.changePassword.confirmPassword}
          purpose="new"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          onBlur={() => setLeftConfirm(true)}
          error={confirmError}
          showPasswordLabel={copy.common.showPassword}
          hidePasswordLabel={copy.common.hidePassword}
        />
        <Card>
          <ToggleRow
            title={copy.security.changePassword.signOutOthers}
            detail={copy.security.changePassword.signOutOthersDetail}
            isOn={signOutOtherDevices}
            onChangeOn={setSignOutOtherDevices}
          />
        </Card>
        {formError ? (
          <Banner tone="deny" announce="alert" message={formError} />
        ) : !isOnline ? (
          <AppText variant="meta" tone="secondary">
            {copy.common.needsInternet}
          </AppText>
        ) : null}
      </View>
      <ConfirmSheet
        isOpen={isForgotSheetOpen}
        onClose={() => setForgotSheetOpen(false)}
        title={copy.security.changePassword.forgotSheetTitle}
        body={copy.security.changePassword.forgotSheetBody}
        confirmLabel={copy.security.changePassword.forgotSheetConfirm}
        cancelLabel={copy.security.changePassword.forgotSheetCancel}
        isConfirming={signOut.isPending}
        onConfirm={() => signOut.mutate(undefined)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, paddingBottom: 16 },
  field: { gap: 8 },
});
