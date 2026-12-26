// 47 · Add a meter (AddMeter.dc.html)
import { formatMeterNumberInput, parseMeterNumber } from "@gatepass/core";
import { useSubmissionKey } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  Button,
  ChipGroup,
  HeaderBar,
  Screen,
  SegmentedControl,
  TextField,
  useTheme,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import type {
  CreateMeterRequest,
  Disco,
  MeterType,
} from "../api/powerApi";
import {
  useCreateMeter,
  useDebouncedValue,
  useMeterValidation,
} from "../hooks/useAddMeter";
import { useMeters } from "../hooks/useMeters";
import {
  DISCOS,
  METER_TYPES,
  discoName,
  findSavedMeter,
} from "../model/power";

/** The DisCo is asked this long after the last digit was typed. */
const VALIDATION_DELAY_MILLISECONDS = 500;
/** 13 digits in fours: `0451 2287 9910 3`. */
const FORMATTED_METER_NUMBER_LENGTH = 16;
const NICKNAME_MAXIMUM_LENGTH = 20;

const DISCO_OPTIONS = DISCOS.map((disco) => ({
  value: disco,
  label: copy.power.discoShortNames[disco],
}));

const METER_TYPE_OPTIONS = METER_TYPES.map((meterType) => ({
  value: meterType,
  label: copy.power.meterTypes[meterType],
}));

/** The words for a DisCo check or a save the platform refused. */
function meterErrorMessage(thrownValue: unknown, disco: Disco): string {
  const appError = toAppError(thrownValue);
  if (appError.code === "METER_NOT_FOUND") {
    return copy.power.addMeter.notFound(discoName(disco));
  }
  if (appError.code === "VENDING_UNAVAILABLE") {
    return copy.power.addMeter.unreachable(discoName(disco));
  }
  if (appError.status === 409) {
    return copy.power.addMeter.duplicate;
  }
  // The home already holds its five meters (`meterNumber`, issue
  // `LIMIT_REACHED`): the platform's sentence says so.
  const meterNumberMessage = appError.fieldMessage("meterNumber");
  if (meterNumberMessage !== undefined) {
    return meterNumberMessage;
  }
  return generalErrorMessage(appError);
}

/**
 * Register an electricity meter: DisCo, type and number. The number is
 * checked with the DisCo half a second after the last digit, and the name
 * and address it answers are shown so the user can see it is theirs.
 * "Save meter" works only after that check passed; it returns to Buy
 * power with the new meter selected.
 */
export function AddMeter() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const isOnline = useIsOnline();
  const metersQuery = useMeters();
  const createMeterMutation = useCreateMeter();
  const { keyFor, renewKey } = useSubmissionKey();

  const [disco, setDisco] = useState<Disco>("EKO");
  const [meterType, setMeterType] = useState<MeterType>("PREPAID");
  const [meterNumberText, setMeterNumberText] = useState("");
  const [nickname, setNickname] = useState("");
  const [saveErrorMessage, setSaveErrorMessage] = useState<string | null>(null);

  const debouncedMeterNumberText = useDebouncedValue(
    meterNumberText,
    VALIDATION_DELAY_MILLISECONDS,
  );
  const meterNumber = parseMeterNumber(meterNumberText);
  const hasStoppedTyping = debouncedMeterNumberText === meterNumberText;
  const savedMeter =
    meterNumber === null
      ? undefined
      : findSavedMeter(metersQuery.data ?? [], disco, meterNumber);
  const isDuplicate = savedMeter !== undefined;
  const validationQuery = useMeterValidation(
    meterNumber !== null && hasStoppedTyping && !isDuplicate && isOnline
      ? { disco, type: meterType, meterNumber }
      : null,
  );
  const isWaitingForCheck =
    meterNumber !== null &&
    !isDuplicate &&
    isOnline &&
    (!hasStoppedTyping || validationQuery.isFetching);
  const validation =
    meterNumber !== null && hasStoppedTyping && !isDuplicate
      ? validationQuery.data
      : undefined;

  function save() {
    if (meterNumber === null || validation === undefined) {
      return;
    }
    const trimmedNickname = nickname.trim();
    const request: CreateMeterRequest = {
      disco,
      type: meterType,
      meterNumber,
      ...(trimmedNickname === "" ? {} : { nickname: trimmedNickname }),
    };
    setSaveErrorMessage(null);
    createMeterMutation.mutate(
      { request, idempotencyKey: keyFor(request) },
      {
        onSuccess(meter) {
          renewKey();
          navigation.popTo("Power", { meterId: meter.id });
        },
        onError(thrownValue) {
          if (toAppError(thrownValue).code === "IDEMPOTENCY_KEY_REUSED") {
            renewKey();
          }
          setSaveErrorMessage(meterErrorMessage(thrownValue, disco));
        },
      },
    );
  }

  const isSaving = createMeterMutation.isPending;

  return (
    <Screen
      footer={
        <Button
          label={copy.power.addMeter.save}
          disabled={validation === undefined || isWaitingForCheck || !isOnline}
          isLoading={isSaving}
          onPress={save}
        />
      }
    >
      <HeaderBar
        title={copy.power.addMeter.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.goBack}
      />
      <View style={styles.content}>
        <AppText variant="body" tone="secondary">
          {copy.power.addMeter.intro}
        </AppText>
        {!isOnline ? (
          <Banner tone="check" variant="row" message={copy.common.offline} />
        ) : null}
        <View style={styles.section}>
          <AppText variant="eyebrow" tone="secondary">
            {copy.power.addMeter.discoHeading}
          </AppText>
          <ChipGroup
            accessibilityLabel={copy.power.addMeter.discoHeading}
            options={DISCO_OPTIONS}
            value={disco}
            isDisabled={isSaving}
            onChangeValue={(chosenDisco) => {
              setDisco(chosenDisco);
              setSaveErrorMessage(null);
            }}
          />
        </View>
        <View style={styles.section}>
          <AppText variant="eyebrow" tone="secondary">
            {copy.power.addMeter.typeHeading}
          </AppText>
          <SegmentedControl
            accessibilityLabel={copy.power.addMeter.typeHeading}
            options={METER_TYPE_OPTIONS}
            value={meterType}
            isDisabled={isSaving}
            onChangeValue={(chosenMeterType) => {
              setMeterType(chosenMeterType);
              setSaveErrorMessage(null);
            }}
          />
        </View>
        <TextField
          label={copy.power.addMeter.meterNumberLabel}
          value={meterNumberText}
          onChangeText={(enteredText) => {
            setMeterNumberText(formatMeterNumberInput(enteredText));
            setSaveErrorMessage(null);
          }}
          keyboardType="number-pad"
          maxLength={FORMATTED_METER_NUMBER_LENGTH}
          editable={!isSaving}
        />
        {isDuplicate ? (
          <Banner
            tone="check"
            variant="row"
            announce="status"
            message={copy.power.addMeter.duplicate}
          />
        ) : isWaitingForCheck ? (
          <Banner
            tone="neutral"
            variant="row"
            icon="clock"
            announce="status"
            message={copy.power.addMeter.checking(discoName(disco))}
          />
        ) : validation !== undefined ? (
          <Banner tone="allow" variant="row" icon="check" announce="status">
            <AppText
              variant="body"
              weight="semiBold"
              style={{ color: theme.colors.status.allow.text }}
            >
              {validation.customerName}
            </AppText>
            {"\n"}
            {copy.power.addMeter.validatedDetail(
              validation.address,
              validation.tariffBand,
            )}
          </Banner>
        ) : validationQuery.isError && meterNumber !== null && hasStoppedTyping ? (
          <View style={styles.checkFailed}>
            <Banner
              tone="deny"
              variant="row"
              announce="alert"
              message={meterErrorMessage(validationQuery.error, disco)}
            />
            {toAppError(validationQuery.error).code !== "METER_NOT_FOUND" ? (
              <Button
                variant="text"
                dimension="small"
                label={copy.common.tryAgain}
                onPress={() => void validationQuery.refetch()}
              />
            ) : null}
          </View>
        ) : null}
        <TextField
          label={copy.power.addMeter.nicknameLabel}
          value={nickname}
          onChangeText={setNickname}
          maxLength={NICKNAME_MAXIMUM_LENGTH}
          editable={!isSaving}
        />
        {saveErrorMessage !== null ? (
          <Banner
            tone="deny"
            variant="row"
            announce="alert"
            message={saveErrorMessage}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingBottom: 16 },
  section: { gap: 10 },
  checkFailed: { gap: 4, alignItems: "flex-start" },
});
