// 30 · No internet (Offline.dc.html)
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Avatar,
  Button,
  Card,
  Icon,
  type IconName,
  Screen,
  StatusPill,
  initialsOf,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { powerColors } from "@gatepass/tokens";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useCan, useTenantContext } from "../../../lib/access";
import { recheckConnectivity } from "../../../lib/connectivity";
import {
  IS_OFFLINE_PASS_CREATION_AVAILABLE,
  RejectedPassRow,
  removeOfflinePass,
  useOfflinePassQueue,
} from "../../passes";
import { HomeHeader } from "../components/HomeHeader";

/**
 * Home without a connection: what still works, the passes made on the
 * phone that wait to sync (each opens 20 with its QR and code) and "Make a
 * pass offline". Receipts that were opened and tokens that were delivered
 * are kept on the phone, so the Payments tab still shows them: the row
 * that says so is drawn for whoever may see payments or buy power.
 */
export function Offline() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const showToast = useToast();
  const user = useSessionStore((session) => session.user);
  const tenantContext = useTenantContext();
  const canManagePasses = useCan("passes.manage");
  const canSeeMoney = useCan("money.view");
  const canBuyPower = useCan("power.buy");
  const canSeeSavedPayments = canSeeMoney || canBuyPower;
  const queuedPasses = useOfflinePassQueue(tenantContext?.tenancyId ?? "");
  const [isChecking, setChecking] = useState(false);

  const fullName = user ? `${user.firstName} ${user.lastName}` : "";
  const canMakePassOffline =
    IS_OFFLINE_PASS_CREATION_AVAILABLE && canManagePasses;

  function tryAgain() {
    setChecking(true);
    void recheckConnectivity()
      .then((isOnline) => {
        // Online again: the Home tab swaps this screen for Home (16).
        if (!isOnline) {
          showToast(copy.home.offline.stillOffline);
        }
      })
      .catch(() => showToast(copy.home.offline.stillOffline))
      .finally(() => setChecking(false));
  }

  return (
    <Screen edges={TAB_SCREEN_EDGES} margin="none" contentStyle={styles.screen}>
      <View
        accessibilityRole="alert"
        style={[
          styles.banner,
          {
            backgroundColor: powerColors.offlineBannerBackground,
            paddingHorizontal: theme.spacing.screenMargin,
          },
        ]}
      >
        <Icon
          name="warning"
          size={18}
          color={powerColors.offlineBannerText}
        />
        <AppText
          variant="bodySmall"
          weight="semiBold"
          style={[styles.bannerText, { color: powerColors.offlineBannerText }]}
        >
          {copy.home.offline.banner}
        </AppText>
      </View>
      <View
        style={[
          styles.content,
          { paddingHorizontal: theme.spacing.screenMargin },
        ]}
      >
        <HomeHeader
          initials={initialsOf(fullName)}
          title={copy.home.offline.title}
          homeLabel={
            tenantContext
              ? copy.home.header.unitChip(
                  tenantContext.unitLabel,
                  tenantContext.estateName,
                )
              : ""
          }
          onAvatarPress={() => navigation.navigate("MeStack")}
        />
        <Card style={styles.card}>
          <AppText variant="bodyLarge" weight="bold">
            {copy.home.offline.worksHeading}
          </AppText>
          {canMakePassOffline ? (
            <WorksRow icon="check" text={copy.home.offline.worksMakingPasses} />
          ) : null}
          <WorksRow icon="check" text={copy.home.offline.worksSharingCodes} />
          {canSeeSavedPayments ? (
            <WorksRow icon="check" text={copy.home.offline.worksReceipts} />
          ) : null}
          <WorksRow
            icon="clock"
            text={copy.home.offline.waitsForSignal}
            isWaiting
          />
        </Card>
        {queuedPasses.map((queuedPass) => {
          if (queuedPass.state === "REJECTED") {
            return (
              <RejectedPassRow
                key={queuedPass.clientRef}
                queuedPass={queuedPass}
                onRemovePress={() =>
                  void removeOfflinePass(queuedPass.clientRef)
                }
              />
            );
          }
          const guestName =
            queuedPass.guestName ??
            queuedPass.company ??
            (queuedPass.type === "DELIVERY"
              ? copy.passes.unnamedDelivery
              : copy.passes.unnamedGuest);
          return (
            <Pressable
              key={queuedPass.clientRef}
              accessibilityRole="button"
              accessibilityLabel={copy.home.offline.openQueuedLabel(guestName)}
              onPress={() =>
                navigation.navigate("PassShare", {
                  passId: queuedPass.clientRef,
                })
              }
            >
              <Card style={styles.queued}>
                <Avatar
                  initials={initialsOf(guestName)}
                  tone="tint"
                  shape="tile"
                />
                <View style={styles.queuedWords}>
                  <AppText variant="body" weight="bold">
                    {copy.home.offline.queuedTitle(guestName)}
                  </AppText>
                  <AppText variant="meta" tone="secondary">
                    {copy.home.offline.queuedDetail}
                  </AppText>
                </View>
                <StatusPill
                  tone="check"
                  label={copy.home.offline.waitingChip}
                />
              </Card>
            </Pressable>
          );
        })}
        <View style={styles.actions}>
          {canMakePassOffline ? (
            <Button
              label={copy.home.offline.makePassOffline}
              leadingIcon={
                <Icon name="plus" size={18} color={theme.colors.actionText} />
              }
              onPress={() => navigation.navigate("NewPass")}
            />
          ) : null}
          <Button
            label={copy.home.offline.tryAgain}
            variant="secondary"
            isLoading={isChecking}
            leadingIcon={
              <Icon name="refresh" size={18} color={theme.colors.textPrimary} />
            }
            onPress={tryAgain}
          />
        </View>
      </View>
    </Screen>
  );
}

function WorksRow({
  icon,
  text,
  isWaiting = false,
}: {
  icon: IconName;
  text: string;
  /** Grey: waits for a connection. */
  isWaiting?: boolean;
}) {
  const theme = useTheme();
  return (
    <View style={styles.worksRow}>
      <Icon
        name={icon}
        size={18}
        color={
          isWaiting
            ? theme.colors.textPlaceholder
            : theme.colors.status.allow.solid
        }
      />
      <AppText
        variant="bodySmall"
        tone={isWaiting ? "secondary" : "primary"}
        style={styles.worksText}
      >
        {text}
      </AppText>
    </View>
  );
}

/** The tab bar covers the bottom inset. */
const TAB_SCREEN_EDGES = ["top", "left", "right"] as const;

const styles = StyleSheet.create({
  screen: { paddingVertical: 0 },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
  },
  bannerText: { flex: 1 },
  content: { gap: 20, paddingTop: 16, paddingBottom: 32 },
  card: { gap: 12 },
  worksRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  worksText: { flex: 1 },
  queued: { flexDirection: "row", alignItems: "center", gap: 12 },
  queuedWords: { flex: 1, gap: 2 },
  actions: { gap: 10 },
});
