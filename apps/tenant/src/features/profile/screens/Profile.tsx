// 48 · Me and settings (Profile.dc.html)
import { formatPhone } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Avatar,
  Button,
  Card,
  ConfirmSheet,
  Icon,
  type IconName,
  IconButton,
  LargeTitleHeader,
  ListCard,
  ListRow,
  Screen,
  SectionHeading,
  SkeletonBlock,
  SkeletonGroup,
  StatStrip,
  type StatStripCell,
  StatusPill,
  ToggleRow,
  initialsOf,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useCan, useTenantContext } from "../../../lib/access";
import { useIsOnline } from "../../../lib/connectivity";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { useHousehold } from "../../household";
import {
  useNotificationPreferences,
  useSaveNotificationPreferences,
} from "../../notifications/shared";
import { usePasses } from "../../passes/shared";
import { useRequestDataExport } from "../../privacy";
import { useTenancy } from "../../tenancy";
import {
  householdPeopleCount,
  passMakerCount,
  rentDueCell,
  tenancyRowDetail,
} from "../model/profileView";

/**
 * The Me tab: who is signed in, the home at a glance, shortcuts to the
 * tenancy, household and visit log, the WhatsApp switch, the data rights
 * and "Sign out". A household member sees the same screen without the rent
 * cell and the tenancy row.
 */
export function Profile() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const user = useSessionStore((session) => session.user);
  const tenantContext = useTenantContext();
  const isOwner = useCan("tenancy.manage");
  const hasHome = tenantContext !== null;
  const householdQuery = useHousehold({ isEnabled: hasHome });
  const activePassesQuery = usePasses("ACTIVE", { isEnabled: hasHome });
  const tenancyQuery = useTenancy({ isEnabled: hasHome && isOwner });
  const preferencesQuery = useNotificationPreferences();
  const savePreferences = useSaveNotificationPreferences();
  const requestDataExport = useRequestDataExport();
  const [isExportSheetOpen, setExportSheetOpen] = useState(false);

  const profileCopy = copy.profile.me;
  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() : "";
  const subtitle =
    tenantContext === null
      ? undefined
      : tenantContext.role === "OWNER"
        ? profileCopy.tenantSubtitle(
            tenantContext.unitLabel,
            tenantContext.estateName,
          )
        : profileCopy.householdSubtitle(
            tenantContext.unitLabel,
            tenantContext.estateName,
          );

  const members = householdQuery.data;
  const passSummary = activePassesQuery.data?.pages[0]?.summary;
  const tenancy = tenancyQuery.data;
  const rentDue = rentDueCell(tenancy?.nextDueOn);
  const isGlanceLoading =
    hasHome &&
    members === undefined &&
    passSummary === undefined &&
    (householdQuery.isPending || activePassesQuery.isPending);

  const glanceCells: StatStripCell[] = [
    {
      key: "household",
      label: profileCopy.householdLabel,
      value:
        members === undefined
          ? profileCopy.notKnown
          : String(householdPeopleCount(members)),
      detail:
        members === undefined
          ? undefined
          : profileCopy.householdUnit(householdPeopleCount(members)),
      onPress: () => navigation.navigate("Household"),
    },
    {
      key: "activePasses",
      label: profileCopy.activePassesLabel,
      value:
        passSummary === undefined
          ? profileCopy.notKnown
          : String(passSummary.active),
      detail:
        passSummary === undefined
          ? undefined
          : profileCopy.insideNow(passSummary.insideNow.length),
      hasLiveDot: (passSummary?.insideNow.length ?? 0) > 0,
      onPress: () => navigation.navigate("MainTabs", { screen: "Passes" }),
    },
    ...(isOwner
      ? [
          {
            key: "rentDue",
            label: profileCopy.rentDueLabel,
            value: rentDue.value,
            detail: rentDue.detail,
            onPress: () => navigation.navigate("Tenancy"),
          },
        ]
      : []),
  ];

  const preferences = preferencesQuery.data;

  function changeWhatsAppReminders(isOn: boolean) {
    if (preferences === undefined) {
      return;
    }
    savePreferences.mutate(
      {
        ...preferences,
        channels: { ...preferences.channels, whatsapp: isOn },
      },
      {
        onError(thrownValue) {
          const appError = toAppError(thrownValue);
          showToast(
            appError.code === "PREFERENCE_LOCKED" && appError.message
              ? appError.message
              : appError.isNetworkError
                ? generalErrorMessage(appError)
                : profileCopy.whatsAppSaveFailed,
          );
        },
      },
    );
  }

  function prepareDataExport() {
    requestDataExport.mutate(undefined, {
      onSuccess() {
        setExportSheetOpen(false);
        navigation.navigate("DataExportRequested");
      },
      onError(thrownValue: unknown) {
        setExportSheetOpen(false);
        showToast(generalErrorMessage(toAppError(thrownValue)));
      },
    });
  }

  return (
    <Screen edges={TAB_SCREEN_EDGES} contentStyle={styles.content}>
      <LargeTitleHeader
        title={profileCopy.title}
        subtitle={subtitle}
        rightSlot={
          <IconButton
            icon="gear"
            accessibilityLabel={profileCopy.settingsLabel}
            onPress={() => navigation.navigate("Settings")}
          />
        }
      />

      <Pressable
        accessibilityRole="link"
        accessibilityLabel={profileCopy.editLabel(fullName)}
        onPress={() => navigation.navigate("EditProfile")}
        style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
      >
        <Card>
          <View style={styles.identity}>
            <Avatar initials={initialsOf(fullName)} tone="dark" />
            <View style={styles.identityText}>
              <AppText variant="bodyLarge" weight="bold" numberOfLines={1}>
                {fullName}
              </AppText>
              {user?.phone ? (
                <AppText
                  variant="bodySmall"
                  tone="secondary"
                  style={{ fontVariant: ["tabular-nums"] }}
                >
                  {formatPhone(user.phone)}
                </AppText>
              ) : null}
            </View>
            <StatusPill tone="neutral" label={profileCopy.edit} />
          </View>
        </Card>
      </Pressable>

      {hasHome ? (
        <View style={styles.section}>
          <SectionHeading title={profileCopy.glanceHeading} />
          {isGlanceLoading ? (
            <SkeletonGroup accessibilityLabel={profileCopy.glanceLoadingLabel}>
              <SkeletonBlock height={96} shape="card" />
            </SkeletonGroup>
          ) : (
            <StatStrip
              accessibilityLabel={profileCopy.glanceHeading}
              cells={glanceCells}
            />
          )}
        </View>
      ) : null}

      <View style={styles.section}>
        <SectionHeading title={profileCopy.homeHeading} />
        <ListCard accessibilityLabel={profileCopy.homeHeading}>
          {hasHome && isOwner ? (
            <ListRow
              leading={<RowTile icon="document" />}
              title={profileCopy.tenancy}
              subtitle={tenancyRowDetail(tenancy)}
              trailing={<Chevron />}
              onPress={() => navigation.navigate("Tenancy")}
            />
          ) : null}
          {hasHome ? (
            <ListRow
              leading={<RowTile icon="people" />}
              title={profileCopy.household}
              subtitle={
                !isOwner
                  ? profileCopy.householdMemberDetail
                  : members === undefined
                    ? undefined
                    : passMakerCount(members) > 0
                      ? profileCopy.membersCanMakePasses(
                          passMakerCount(members),
                        )
                      : profileCopy.householdOnlyYou
              }
              trailing={<Chevron />}
              onPress={() => navigation.navigate("Household")}
            />
          ) : null}
          {hasHome ? (
            <ListRow
              leading={<RowTile icon="clock" />}
              title={profileCopy.visitLog}
              subtitle={profileCopy.visitLogDetail}
              trailing={<Chevron />}
              onPress={() => navigation.navigate("VisitLog")}
            />
          ) : null}
          <ListRow
            leading={<RowTile icon="home" />}
            title={profileCopy.joinAnotherHome}
            subtitle={profileCopy.joinAnotherHomeDetail}
            trailing={<Chevron />}
            onPress={() => navigation.navigate("JoinInvite")}
          />
        </ListCard>
      </View>

      <View style={styles.section}>
        <SectionHeading title={profileCopy.preferencesHeading} />
        <ListCard accessibilityLabel={profileCopy.preferencesHeading}>
          {hasHome ? (
            <View
              style={[
                styles.switchRow,
                { paddingHorizontal: theme.spacing.cardPadding },
              ]}
            >
              <ToggleRow
                title={profileCopy.whatsAppReminders}
                detail={
                  isOwner
                    ? profileCopy.whatsAppRemindersDetail
                    : profileCopy.whatsAppRemindersMemberDetail
                }
                // On until the saved setting is known, as designed.
                isOn={preferences?.channels.whatsapp ?? true}
                isDisabled={preferences === undefined || !isOnline}
                onChangeOn={changeWhatsAppReminders}
              />
            </View>
          ) : null}
          <ListRow
            leading={<RowTile icon="gear" />}
            title={profileCopy.allSettings}
            subtitle={profileCopy.allSettingsDetail}
            trailing={<Chevron />}
            onPress={() => navigation.navigate("Settings")}
          />
        </ListCard>
      </View>

      <View style={styles.section}>
        <SectionHeading title={profileCopy.dataHeading} />
        <ListCard accessibilityLabel={profileCopy.dataHeading}>
          {hasHome ? (
            <ListRow
              leading={<RowTile icon="upload" />}
              title={profileCopy.downloadMyData}
              subtitle={profileCopy.downloadMyDataDetail}
              trailing={<Chevron />}
              onPress={() => setExportSheetOpen(true)}
            />
          ) : null}
          <ListRow
            leading={<RowTile icon="shieldCheck" />}
            title={profileCopy.privacy}
            subtitle={profileCopy.privacyDetail}
            trailing={<Chevron />}
            onPress={() => navigation.navigate("Privacy")}
          />
          <ListRow
            leading={<RowTile icon="trash" isDestructive />}
            title={profileCopy.deleteAccount}
            titleTone="deny"
            subtitle={profileCopy.deleteAccountDetail}
            trailing={<Chevron />}
            onPress={() => navigation.navigate("DeleteAccount")}
          />
        </ListCard>
      </View>

      <Button
        label={profileCopy.signOut}
        variant="destructiveOutline"
        leadingIcon={
          <Icon
            name="signOut"
            size={18}
            color={theme.colors.status.deny.text}
          />
        }
        onPress={() => navigation.navigate("SignOutSheet")}
      />

      <ConfirmSheet
        isOpen={isExportSheetOpen}
        onClose={() => setExportSheetOpen(false)}
        title={profileCopy.exportSheetTitle}
        body={profileCopy.exportSheetBody}
        confirmLabel={profileCopy.exportSheetConfirm}
        cancelLabel={profileCopy.exportSheetCancel}
        onConfirm={prepareDataExport}
        isConfirming={requestDataExport.isPending}
      />
    </Screen>
  );
}

/** The 40 pt tinted icon tile at the left of a row. */
function RowTile({
  icon,
  isDestructive = false,
}: {
  icon: IconName;
  isDestructive?: boolean;
}) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.tile,
        {
          borderRadius: theme.radii.tile,
          backgroundColor: isDestructive
            ? theme.colors.status.deny.background
            : theme.colors.status.allow.background,
        },
      ]}
    >
      <Icon
        name={icon}
        size={20}
        color={
          isDestructive ? theme.colors.status.deny.text : theme.colors.accent
        }
      />
    </View>
  );
}

function Chevron() {
  const theme = useTheme();
  return (
    <Icon name="chevronRight" size={18} color={theme.colors.textPlaceholder} />
  );
}

/** The tab bar covers the bottom inset. */
const TAB_SCREEN_EDGES = ["top", "left", "right"] as const;

const styles = StyleSheet.create({
  content: { gap: 24, paddingTop: 16, paddingBottom: 32 },
  identity: { flexDirection: "row", alignItems: "center", gap: 14 },
  identityText: { flex: 1, gap: 2 },
  section: { gap: 12 },
  switchRow: { paddingVertical: 12 },
  tile: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});
