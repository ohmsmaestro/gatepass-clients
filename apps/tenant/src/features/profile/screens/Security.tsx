// 52 · Password & security (Security.dc.html)
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  Button,
  HeaderBar,
  Icon,
  ListCard,
  ListRow,
  Screen,
  SkeletonGroup,
  SkeletonListCard,
  StatusPill,
  ToggleRow,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { useSecurityPreferences } from "../../../state/securityPreferences";
import type { SignedInDevice } from "../api/securityApi";
import {
  useSignOutDevice,
  useSignedInDevices,
} from "../hooks/useSecurityDevices";
import {
  devicePlace,
  lastActiveText,
  passwordAgeText,
} from "../model/securityDevices";

/** The "… was signed out." banner stays this long. */
const SIGNED_OUT_BANNER_MILLISECONDS = 5_000;

/**
 * Security hub: change the password or the app PIN, the two switches kept
 * on the phone, the phones signed in to the account (another phone is
 * signed out at once, without a dialog) and the duress-PIN note.
 */
export function Security() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"Security">();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const passwordChangedAt = useSessionStore(
    (session) => session.user?.passwordChangedAt,
  );
  const preferences = useSecurityPreferences();
  const devicesQuery = useSignedInDevices();
  const signOutDevice = useSignOutDevice();
  const [signedOutLabel, setSignedOutLabel] = useState<string | null>(null);

  // "App PIN changed", once, on the way back from Change app PIN.
  const notice = route.params?.notice;
  const shownNotice = useRef(false);
  useEffect(() => {
    if (notice === "pinChanged" && !shownNotice.current) {
      shownNotice.current = true;
      showToast(copy.security.hub.pinChanged);
      navigation.setParams({ notice: undefined });
    }
  }, [notice, navigation, showToast]);

  useEffect(() => {
    if (signedOutLabel === null) {
      return undefined;
    }
    const timer = setTimeout(
      () => setSignedOutLabel(null),
      SIGNED_OUT_BANNER_MILLISECONDS,
    );
    return () => clearTimeout(timer);
  }, [signedOutLabel]);

  function signOut(device: SignedInDevice) {
    setSignedOutLabel(null);
    signOutDevice.mutate(device, {
      onSuccess() {
        setSignedOutLabel(device.label);
      },
      onError(thrownValue) {
        const appError = toAppError(thrownValue);
        showToast(
          appError.isNetworkError
            ? generalErrorMessage(appError)
            : copy.security.hub.signOutFailed(device.label),
        );
      },
    });
  }

  const now = new Date();
  const devices = devicesQuery.data;
  const chevron = (
    <Icon name="chevronRight" size={18} color={theme.colors.textPlaceholder} />
  );

  return (
    <Screen>
      <HeaderBar
        title={copy.security.hub.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={() => navigation.goBack()}
      />
      <View style={styles.body}>
        <ListCard accessibilityLabel={copy.security.hub.credentialsLabel}>
          <ListRow
            title={copy.security.hub.changePassword}
            subtitle={passwordAgeText(passwordChangedAt, now) ?? undefined}
            trailing={chevron}
            onPress={() => navigation.navigate("ChangePassword")}
          />
          <ListRow
            title={copy.security.hub.changePin}
            subtitle={copy.security.hub.changePinDetail}
            trailing={chevron}
            onPress={() => navigation.navigate("ChangePin")}
          />
        </ListCard>

        <ListCard accessibilityLabel={copy.security.hub.preferencesLabel}>
          <View
            style={[
              styles.toggle,
              { paddingHorizontal: theme.spacing.cardPadding },
            ]}
          >
            <ToggleRow
              title={copy.security.hub.lockOnLeave}
              detail={copy.security.hub.lockOnLeaveDetail}
              isOn={preferences.lockOnLeave}
              onChangeOn={preferences.setLockOnLeave}
            />
          </View>
          <View
            style={[
              styles.toggle,
              { paddingHorizontal: theme.spacing.cardPadding },
            ]}
          >
            <ToggleRow
              title={copy.security.hub.hideBalances}
              detail={copy.security.hub.hideBalancesDetail}
              isOn={preferences.hideBalances}
              onChangeOn={preferences.setHideBalances}
            />
          </View>
        </ListCard>

        <View style={styles.section}>
          <AppText variant="eyebrow" tone="secondary">
            {copy.security.hub.devicesHeading}
          </AppText>
          {devices ? (
            <ListCard accessibilityLabel={copy.security.hub.devicesHeading}>
              {devices.map((device) => {
                const place = devicePlace(device.coarseLocation);
                const detail = copy.security.hub.deviceDetail(
                  place,
                  device.current
                    ? copy.security.hub.activeNow
                    : lastActiveText(device.lastActiveAt, now),
                );
                const isSigningOut =
                  signOutDevice.isPending &&
                  signOutDevice.variables?.id === device.id;
                return (
                  <ListRow
                    key={device.id}
                    title={
                      device.current
                        ? copy.security.hub.thisPhone(device.label)
                        : device.label
                    }
                    subtitle={detail}
                    trailing={
                      device.current ? (
                        <StatusPill
                          tone="allow"
                          label={copy.security.hub.current}
                        />
                      ) : (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={copy.security.hub.signOutDeviceLabel(
                            device.label,
                          )}
                          accessibilityState={{
                            disabled: !isOnline || signOutDevice.isPending,
                            busy: isSigningOut,
                          }}
                          disabled={!isOnline || signOutDevice.isPending}
                          hitSlop={12}
                          onPress={() => signOut(device)}
                          style={[
                            styles.signOut,
                            {
                              minHeight: theme.sizes.touchTarget,
                              opacity: !isOnline ? 0.5 : 1,
                            },
                          ]}
                        >
                          {isSigningOut ? (
                            <ActivityIndicator
                              color={theme.colors.status.deny.text}
                            />
                          ) : (
                            <AppText variant="label" weight="semiBold" tone="deny">
                              {copy.security.hub.signOut}
                            </AppText>
                          )}
                        </Pressable>
                      )
                    }
                  />
                );
              })}
            </ListCard>
          ) : devicesQuery.isError ? (
            <View style={styles.devicesFailed}>
              <AppText variant="bodySmall" tone="secondary">
                {toAppError(devicesQuery.error).isNetworkError
                  ? copy.common.offline
                  : copy.security.hub.devicesFailed}
              </AppText>
              <Button
                label={copy.common.tryAgain}
                variant="secondary"
                dimension="small"
                isBlock={false}
                isLoading={devicesQuery.isFetching}
                onPress={() => void devicesQuery.refetch()}
              />
            </View>
          ) : (
            <SkeletonGroup accessibilityLabel={copy.security.hub.devicesLoading}>
              <SkeletonListCard rowCount={2} />
            </SkeletonGroup>
          )}
          {signedOutLabel !== null ? (
            <Banner
              tone="allow"
              icon="check"
              announce="status"
              message={copy.security.hub.signedOut(signedOutLabel)}
            />
          ) : null}
          {!isOnline && devices ? (
            <AppText variant="meta" tone="secondary">
              {copy.common.needsInternet}
            </AppText>
          ) : null}
        </View>

        <Banner tone="deny" icon="shieldCheck">
          <AppText variant="bodySmall" weight="bold" tone="deny">
            {copy.security.hub.duressTitle}
          </AppText>
          {copy.security.hub.duressBody}
        </Banner>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, paddingBottom: 24 },
  section: { gap: 10 },
  toggle: { paddingVertical: 8 },
  signOut: { justifyContent: "center" },
  devicesFailed: { gap: 10, alignItems: "flex-start" },
});
