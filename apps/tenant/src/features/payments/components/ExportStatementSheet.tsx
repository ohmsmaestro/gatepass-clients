import { parseDayKey, toDayKey, todayDayKey } from "@gatepass/core";
import {
  AppText,
  Banner,
  BottomSheet,
  Button,
  Checkbox,
  DateField,
  SegmentedControl,
  useToast,
} from "@gatepass/mobile-ui";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { openInstalledApp } from "../../../lib/externalLinks";
import { serverNow } from "../../../lib/serverClock";
import { useStatementExport } from "../hooks/useStatementExport";

interface ExportStatementSheetProps {
  isOpen: boolean;
  onClose: () => void;
}

type Period = "THIS_YEAR" | "LAST_YEAR" | "CUSTOM";
type FileFormat = "PDF" | "CSV";

const sheetCopy = copy.payments.exportSheet;
const PERIODS: readonly Period[] = ["THIS_YEAR", "LAST_YEAR", "CUSTOM"];
const FORMATS: readonly FileFormat[] = ["PDF", "CSV"];
const LAST_MONTH = 12;
const LAST_DAY_OF_DECEMBER = 31;

/**
 * Not designed (TEN-179): "Export statement" behind the "Export" pill of
 * 40. A period (this year, last year or two dates) and a format; the
 * statement is prepared in the background and opened when it is ready.
 */
export function ExportStatementSheet({
  isOpen,
  onClose,
}: ExportStatementSheetProps) {
  const showToast = useToast();
  const isOnline = useIsOnline();
  const statementExport = useStatementExport();
  const [period, setPeriod] = useState<Period>("THIS_YEAR");
  const [fileFormat, setFileFormat] = useState<FileFormat>("PDF");
  const [fromDayKey, setFromDayKey] = useState<string | null>(null);
  const [untilDayKey, setUntilDayKey] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | undefined>(undefined);
  const [wantsEmailCopy, setWantsEmailCopy] = useState(false);

  const todayKey = todayDayKey(serverNow());
  const thisYear = parseDayKey(todayKey)?.year ?? new Date().getFullYear();
  const { fileUrl, reset } = statementExport;

  // The file is ready: open it once, then close the sheet.
  useEffect(() => {
    if (fileUrl === undefined) {
      return;
    }
    showToast(wantsEmailCopy ? sheetCopy.readyAndEmailed : sheetCopy.ready);
    // A PDF opens in the in-app browser; a CSV is handed to the system,
    // which saves it or offers the apps that read it.
    void (fileFormat === "PDF"
      ? WebBrowser.openBrowserAsync(fileUrl)
      : openInstalledApp(fileUrl));
    reset();
    onClose();
    // Runs when the link arrives, not when the form changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fileUrl]);

  function close() {
    reset();
    setDateError(undefined);
    onClose();
  }

  function submit() {
    let range: { from: string; to: string };
    if (period === "CUSTOM") {
      if (fromDayKey === null || untilDayKey === null) {
        setDateError(sheetCopy.dateMissing);
        return;
      }
      if (fromDayKey > untilDayKey) {
        setDateError(sheetCopy.dateOrder);
        return;
      }
      range = { from: fromDayKey, to: untilDayKey };
    } else {
      const year = period === "THIS_YEAR" ? thisYear : thisYear - 1;
      range = {
        from: toDayKey(year, 1, 1),
        to:
          period === "THIS_YEAR"
            ? todayKey
            : toDayKey(year, LAST_MONTH, LAST_DAY_OF_DECEMBER),
      };
    }
    setDateError(undefined);
    showToast(sheetCopy.preparing);
    statementExport.start({
      ...range,
      format: fileFormat,
      ...(wantsEmailCopy ? { emailCopy: true } : {}),
    });
  }

  const isPreparing = statementExport.isPreparing;
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={close}
      title={sheetCopy.title}
      isDismissible={!isPreparing}
    >
      <View style={styles.content}>
        <View style={styles.group}>
          <AppText variant="label" tone="label">
            {sheetCopy.periodLabel}
          </AppText>
          <SegmentedControl
            accessibilityLabel={sheetCopy.periodLabel}
            options={PERIODS.map((value) => ({
              value,
              label: sheetCopy.period[value],
            }))}
            value={period}
            onChangeValue={setPeriod}
            isDisabled={isPreparing}
          />
        </View>
        {period === "CUSTOM" ? (
          <View style={styles.dates}>
            <View style={styles.date}>
              <DateField
                label={sheetCopy.from}
                value={fromDayKey}
                onChangeValue={setFromDayKey}
                placeholder={sheetCopy.datePlaceholder}
                maximumDayKey={todayKey}
                isDisabled={isPreparing}
                previousMonthAccessibilityLabel={sheetCopy.previousMonth}
                nextMonthAccessibilityLabel={sheetCopy.nextMonth}
              />
            </View>
            <View style={styles.date}>
              <DateField
                label={sheetCopy.until}
                value={untilDayKey}
                onChangeValue={setUntilDayKey}
                placeholder={sheetCopy.datePlaceholder}
                maximumDayKey={todayKey}
                isDisabled={isPreparing}
                previousMonthAccessibilityLabel={sheetCopy.previousMonth}
                nextMonthAccessibilityLabel={sheetCopy.nextMonth}
              />
            </View>
          </View>
        ) : null}
        {dateError !== undefined ? (
          <Banner tone="deny" variant="row" message={dateError} announce="alert" />
        ) : null}
        <View style={styles.group}>
          <AppText variant="label" tone="label">
            {sheetCopy.formatLabel}
          </AppText>
          <SegmentedControl
            accessibilityLabel={sheetCopy.formatLabel}
            options={FORMATS.map((value) => ({
              value,
              label: sheetCopy.format[value],
            }))}
            value={fileFormat}
            onChangeValue={setFileFormat}
            isDisabled={isPreparing}
          />
        </View>
        <Checkbox
          isChecked={wantsEmailCopy}
          onChangeChecked={setWantsEmailCopy}
          accessibilityLabel={sheetCopy.emailCopy}
          isDisabled={isPreparing}
        >
          <AppText variant="body">{sheetCopy.emailCopy}</AppText>
        </Checkbox>
        {statementExport.hasFailed ? (
          <Banner
            tone="deny"
            message={
              statementExport.emailCopyIssue === "NO_EMAIL_ADDRESS"
                ? sheetCopy.noEmailAddress
                : statementExport.emailCopyIssue === "EMAIL_UNDELIVERABLE"
                  ? sheetCopy.emailUndeliverable
                  : sheetCopy.failed
            }
            announce="alert"
          />
        ) : null}
        <Button
          label={isOnline ? sheetCopy.submit : sheetCopy.needsInternet}
          disabled={!isOnline}
          isLoading={isPreparing}
          onPress={submit}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  group: { gap: 8 },
  dates: { flexDirection: "row", gap: 12 },
  date: { flex: 1 },
});
