import {
  AppText,
  Banner,
  Button,
  Icon,
  StatusPill,
  useTheme,
} from "@gatepass/mobile-ui";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { generalErrorMessage } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import type { AccountResolution } from "../model/accountResolution";

interface AccountNameStatusProps {
  resolution: AccountResolution;
  /** Upper-case verified name, when it is known. */
  legalName: string | null;
  /** "Matches BVN", or "Matches your verified name" for NIN. */
  matchLabel: string;
  onRetryPress: () => void;
}

/**
 * The row under the account number on 109: checking, the account name with
 * its match pill, a mismatch, not found, or the provider being unavailable.
 */
export function AccountNameStatus({
  resolution,
  legalName,
  matchLabel,
  onRetryPress,
}: AccountNameStatusProps) {
  const theme = useTheme();

  if (resolution.kind === "idle") {
    return null;
  }
  if (resolution.kind === "checking") {
    return (
      <View accessibilityLiveRegion="polite" style={styles.row}>
        <ActivityIndicator size="small" color={theme.colors.accent} />
        <AppText variant="bodySmall" tone="secondary">
          {copy.s109.checking}
        </AppText>
      </View>
    );
  }
  if (resolution.kind === "match") {
    return (
      <View
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={`${resolution.accountName}. ${matchLabel}`}
        style={styles.row}
      >
        <Icon
          name="check"
          size={theme.sizes.icon - 6}
          color={theme.colors.status.allow.solid}
        />
        <AppText variant="bodySmall" weight="bold" style={styles.name}>
          {resolution.accountName}
        </AppText>
        <StatusPill tone="allow" label={matchLabel} />
      </View>
    );
  }
  if (resolution.kind === "mismatch") {
    const expectedName = resolution.expectedName ?? legalName;
    return (
      <Banner
        tone="deny"
        variant="row"
        announce="alert"
        message={
          expectedName
            ? copy.s109.mismatch(resolution.accountName, expectedName)
            : copy.s109.mismatchNoLegalName(resolution.accountName)
        }
      />
    );
  }
  if (resolution.kind === "notFound") {
    return (
      <Banner
        tone="deny"
        variant="row"
        announce="alert"
        message={copy.s109.notFound}
      />
    );
  }
  return (
    <View style={styles.retry}>
      <Banner
        tone="check"
        variant="row"
        announce="alert"
        message={
          resolution.kind === "unavailable"
            ? copy.s109.unavailable
            : generalErrorMessage(resolution.error)
        }
      />
      <Button
        label={copy.common.tryAgain}
        variant="secondary"
        dimension="medium"
        onPress={onRetryPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  name: { flex: 1 },
  retry: { gap: 10 },
});
