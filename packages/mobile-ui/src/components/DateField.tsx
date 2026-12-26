import {
  addMonthsToDayKey,
  daysInMonth,
  formatDate,
  parseDayKey,
  toDayKey,
  todayDayKey,
} from "@gatepass/core";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { BottomSheet } from "./BottomSheet";
import { Icon } from "./Icon";
import { IconButton } from "./IconButton";

interface DateBounds {
  /** Earliest day that can be chosen, `YYYY-MM-DD`. */
  minimumDayKey?: string;
  /** Latest day that can be chosen, `YYYY-MM-DD`. */
  maximumDayKey?: string;
}

interface DateFieldProps extends DateBounds {
  label: string;
  /** The chosen day as `YYYY-MM-DD`, or `null` while empty. */
  value: string | null;
  onChangeValue: (dayKey: string) => void;
  placeholder?: string;
  helperText?: string;
  error?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  /** Labels of the month arrows, from the app's copy catalogue. */
  previousMonthAccessibilityLabel?: string;
  nextMonthAccessibilityLabel?: string;
}

/**
 * Date field: shows "1 Feb 2027" with a calendar icon and opens the date
 * picker sheet. The keyboard is never shown.
 */
export function DateField({
  label,
  value,
  onChangeValue,
  placeholder,
  helperText,
  error,
  isRequired = false,
  isDisabled = false,
  minimumDayKey,
  maximumDayKey,
  previousMonthAccessibilityLabel,
  nextMonthAccessibilityLabel,
}: DateFieldProps) {
  const theme = useTheme();
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const hasError = Boolean(error);
  const displayValue = value ? formatDate(value) : undefined;
  return (
    <View style={styles.field}>
      <Text
        style={{
          color: theme.colors.textLabel,
          fontFamily: theme.fonts.interface.semiBold,
          fontSize: theme.fontSizes.label,
        }}
      >
        {label}
        {isRequired ? (
          <Text style={{ color: theme.colors.status.deny.solid }}> *</Text>
        ) : null}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${displayValue ?? placeholder ?? ""}`}
        accessibilityState={{ disabled: isDisabled }}
        disabled={isDisabled}
        onPress={() => setIsSheetOpen(true)}
        style={[
          styles.trigger,
          {
            minHeight: theme.sizes.field,
            borderRadius: theme.radii.field,
            borderColor: hasError
              ? theme.colors.status.deny.border
              : theme.colors.border,
            borderWidth: hasError ? 1.5 : 1,
            backgroundColor: isDisabled
              ? theme.colors.surfaceAlternate
              : theme.colors.surface,
          },
        ]}
      >
        <Text
          numberOfLines={1}
          style={[
            styles.value,
            {
              color: displayValue
                ? theme.colors.textPrimary
                : theme.colors.textPlaceholder,
              fontFamily: theme.fonts.interface.medium,
              fontSize: theme.fontSizes.bodyLarge,
            },
          ]}
        >
          {displayValue ?? placeholder ?? ""}
        </Text>
        <Icon
          name="calendar"
          size={theme.sizes.icon - 4}
          color={theme.colors.textPlaceholder}
        />
      </Pressable>
      {hasError ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{
            color: theme.colors.status.deny.text,
            fontFamily: theme.fonts.interface.medium,
            fontSize: theme.fontSizes.label,
          }}
        >
          {error}
        </Text>
      ) : helperText ? (
        <Text
          style={{
            color: theme.colors.textSecondary,
            fontFamily: theme.fonts.interface.regular,
            fontSize: theme.fontSizes.label,
          }}
        >
          {helperText}
        </Text>
      ) : null}
      <DatePickerSheet
        isOpen={isSheetOpen}
        onClose={() => setIsSheetOpen(false)}
        title={label}
        selectedDayKey={value}
        minimumDayKey={minimumDayKey}
        maximumDayKey={maximumDayKey}
        previousMonthAccessibilityLabel={previousMonthAccessibilityLabel}
        nextMonthAccessibilityLabel={nextMonthAccessibilityLabel}
        onSelect={onChangeValue}
      />
    </View>
  );
}

interface DatePickerSheetProps extends DateBounds {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  selectedDayKey: string | null;
  onSelect: (dayKey: string) => void;
  previousMonthAccessibilityLabel?: string;
  nextMonthAccessibilityLabel?: string;
}

const WEEKDAY_INITIALS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"] as const;
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;
const DAYS_PER_WEEK = 7;
const DAY_CELL_HEIGHT = 44;

/**
 * Month calendar in a bottom sheet (not designed). Weeks start on Monday;
 * days outside the bounds are greyed and cannot be chosen; choosing a day
 * closes the sheet. Day keys are calendar days, independent of time zone.
 */
export function DatePickerSheet({
  isOpen,
  onClose,
  title,
  selectedDayKey,
  onSelect,
  minimumDayKey,
  maximumDayKey,
  previousMonthAccessibilityLabel = "Previous month",
  nextMonthAccessibilityLabel = "Next month",
}: DatePickerSheetProps) {
  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={title}>
      {isOpen ? (
        <MonthCalendar
          selectedDayKey={selectedDayKey}
          minimumDayKey={minimumDayKey}
          maximumDayKey={maximumDayKey}
          previousMonthAccessibilityLabel={previousMonthAccessibilityLabel}
          nextMonthAccessibilityLabel={nextMonthAccessibilityLabel}
          onSelect={(dayKey) => {
            onSelect(dayKey);
            onClose();
          }}
        />
      ) : null}
    </BottomSheet>
  );
}

interface MonthCalendarProps extends DateBounds {
  selectedDayKey: string | null;
  onSelect: (dayKey: string) => void;
  previousMonthAccessibilityLabel: string;
  nextMonthAccessibilityLabel: string;
}

function clampDayKey(dayKey: string, bounds: DateBounds): string {
  if (bounds.minimumDayKey && dayKey < bounds.minimumDayKey) {
    return bounds.minimumDayKey;
  }
  if (bounds.maximumDayKey && dayKey > bounds.maximumDayKey) {
    return bounds.maximumDayKey;
  }
  return dayKey;
}

function MonthCalendar({
  selectedDayKey,
  onSelect,
  minimumDayKey,
  maximumDayKey,
  previousMonthAccessibilityLabel,
  nextMonthAccessibilityLabel,
}: MonthCalendarProps) {
  const theme = useTheme();
  const todayKey = todayDayKey();
  // Opens on the chosen day's month, otherwise the nearest allowed month.
  const [visibleMonthKey, setVisibleMonthKey] = useState(() => {
    const openingDayKey =
      selectedDayKey ?? clampDayKey(todayKey, { minimumDayKey, maximumDayKey });
    return `${openingDayKey.slice(0, 7)}-01`;
  });
  const visibleMonth = parseDayKey(visibleMonthKey);
  if (visibleMonth === null) {
    return null;
  }
  const { year, month } = visibleMonth;
  const dayCount = daysInMonth(year, month);
  // 0 = Monday … 6 = Sunday.
  const leadingBlankCount =
    (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % DAYS_PER_WEEK;
  const cells: (number | null)[] = [
    ...Array.from({ length: leadingBlankCount }, () => null),
    ...Array.from({ length: dayCount }, (_, dayPosition) => dayPosition + 1),
  ];
  while (cells.length % DAYS_PER_WEEK !== 0) {
    cells.push(null);
  }
  const weeks: (number | null)[][] = [];
  for (
    let cellStart = 0;
    cellStart < cells.length;
    cellStart += DAYS_PER_WEEK
  ) {
    weeks.push(cells.slice(cellStart, cellStart + DAYS_PER_WEEK));
  }

  const lastDayOfPreviousMonth = toDayKey(year, month, 0);
  const firstDayOfNextMonth = toDayKey(year, month + 1, 1);
  const canGoBack =
    minimumDayKey === undefined || lastDayOfPreviousMonth >= minimumDayKey;
  const canGoForward =
    maximumDayKey === undefined || firstDayOfNextMonth <= maximumDayKey;

  return (
    <View style={styles.calendar}>
      <View style={styles.monthRow}>
        <IconButton
          icon="chevronLeft"
          accessibilityLabel={previousMonthAccessibilityLabel}
          disabled={!canGoBack}
          onPress={() =>
            setVisibleMonthKey(addMonthsToDayKey(visibleMonthKey, -1))
          }
        />
        <AppText
          variant="bodyLarge"
          weight="bold"
          align="center"
          accessibilityLiveRegion="polite"
          style={styles.monthName}
        >
          {`${MONTH_NAMES[month - 1] ?? ""} ${year}`}
        </AppText>
        <IconButton
          icon="chevronRight"
          accessibilityLabel={nextMonthAccessibilityLabel}
          disabled={!canGoForward}
          onPress={() =>
            setVisibleMonthKey(addMonthsToDayKey(visibleMonthKey, 1))
          }
        />
      </View>
      <View
        style={styles.week}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        {WEEKDAY_INITIALS.map((weekdayInitial) => (
          <AppText
            key={weekdayInitial}
            variant="meta"
            tone="secondary"
            align="center"
            style={styles.cell}
          >
            {weekdayInitial}
          </AppText>
        ))}
      </View>
      {weeks.map((week, weekPosition) => (
        <View key={weekPosition} style={styles.week}>
          {week.map((dayOfMonth, weekdayPosition) => {
            if (dayOfMonth === null) {
              return <View key={weekdayPosition} style={styles.cell} />;
            }
            const dayKey = toDayKey(year, month, dayOfMonth);
            const isSelected = dayKey === selectedDayKey;
            const isToday = dayKey === todayKey;
            const isSelectable =
              (minimumDayKey === undefined || dayKey >= minimumDayKey) &&
              (maximumDayKey === undefined || dayKey <= maximumDayKey);
            return (
              <Pressable
                key={weekdayPosition}
                accessibilityRole="button"
                accessibilityLabel={formatDate(dayKey)}
                accessibilityState={{
                  selected: isSelected,
                  disabled: !isSelectable,
                }}
                disabled={!isSelectable}
                onPress={() => onSelect(dayKey)}
                style={[styles.cell, styles.dayCell]}
              >
                <View
                  style={[
                    styles.dayCircle,
                    {
                      borderRadius: theme.radii.pill,
                      backgroundColor: isSelected
                        ? theme.colors.accent
                        : "transparent",
                      borderColor:
                        isToday && !isSelected
                          ? theme.colors.accent
                          : "transparent",
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: isSelected
                        ? theme.colors.actionText
                        : isSelectable
                          ? theme.colors.textPrimary
                          : theme.colors.textPlaceholder,
                      fontFamily: isSelected
                        ? theme.fonts.numeric.bold
                        : theme.fonts.numeric.medium,
                      fontSize: theme.fontSizes.body,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {dayOfMonth}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
  },
  value: { flex: 1 },
  calendar: { gap: 4, paddingBottom: 8 },
  monthRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  monthName: { flex: 1 },
  week: { flexDirection: "row" },
  cell: { flex: 1 },
  dayCell: {
    height: DAY_CELL_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  dayCircle: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
  },
});
