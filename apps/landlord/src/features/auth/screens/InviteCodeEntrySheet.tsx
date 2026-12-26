// Not designed · Enter your invite code: a sheet over 100 · Landlord sign in
// (LandlordSignIn.dc.html), opened by "Accept invite" (TICKETS LND-131).
import { formatInviteCode } from "@gatepass/core";
import { BottomSheetPanel, Button, TextField } from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import { useLandlordNavigation } from "../../../navigation/types";
import { copy } from "../../../shared/copy/en";
import {
  type InviteCodeFormInput,
  type InviteCodeFormValues,
  inviteCodeFormSchema,
} from "../model/inviteCodeForm";
import { announceFirstInvalidField } from "../../../shared/forms/announceFirstInvalidField";

const INVITE_CODE_DISPLAY_LENGTH = "PLM-4K7Q".length;

/**
 * Takes the code from the estate's message and opens 103 · Landlord invite
 * for it; that screen loads the invite and shows every state of it.
 */
export function InviteCodeEntrySheet() {
  const navigation = useLandlordNavigation();
  const { control, handleSubmit, formState } = useForm<
    InviteCodeFormInput,
    unknown,
    InviteCodeFormValues
  >({
    resolver: zodResolver(inviteCodeFormSchema),
    mode: "onChange",
    defaultValues: { inviteCode: "" },
  });

  const submit = handleSubmit((formValues) => {
    // The sheet gives way to the invite, so Back from 103 lands on sign-in.
    navigation.replace("RegistrationStack", {
      screen: "InviteLanding",
      params: { code: formValues.inviteCode },
    });
  }, announceFirstInvalidField);

  return (
    <BottomSheetPanel onClose={navigation.goBack} title={copy.inviteCode.title}>
      <View style={styles.content}>
        <Controller
          control={control}
          name="inviteCode"
          render={({ field, fieldState }) => (
            <TextField
              label={copy.inviteCode.label}
              value={field.value}
              onChangeText={(enteredCode) =>
                field.onChange(formatInviteCode(enteredCode))
              }
              onBlur={field.onBlur}
              ref={field.ref}
              placeholder={copy.inviteCode.placeholder}
              autoCapitalize="characters"
              autoCorrect={false}
              autoFocus
              maxLength={INVITE_CODE_DISPLAY_LENGTH}
              returnKeyType="go"
              onSubmitEditing={() => void submit()}
              helperText={copy.inviteCode.hint}
              error={
                fieldState.error && fieldState.isTouched
                  ? copy.inviteCode.invalid
                  : undefined
              }
            />
          )}
        />
        <Button
          label={copy.inviteCode.continueLabel}
          disabled={!formState.isValid}
          onPress={() => void submit()}
        />
      </View>
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 8 },
});
