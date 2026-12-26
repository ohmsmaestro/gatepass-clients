// Not designed · Agreement viewer, opened by "Agreement" on 31 · Tenancy card (Tenancy.dc.html)
import {
  AppText,
  Button,
  ErrorState,
  HeaderBar,
  Icon,
  Screen,
  useTheme,
} from "@gatepass/mobile-ui";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { useAgreementUrl } from "../hooks/useTenancyTerms";

/**
 * Opens the agreement PDF. The file's read URL lives five minutes
 * (`GET /tenant/files/{id}`), so it is asked for each time and shown in
 * the in-app browser, which renders PDFs on both platforms. Nothing is
 * kept on the phone: without a connection the screen says "Connect to
 * read this."
 */
export function AgreementViewer() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"AgreementViewer">();
  const fileId = route.params?.fileId;
  const isOnline = useIsOnline();
  const agreementUrl = useAgreementUrl();
  const requestUrl = agreementUrl.mutateAsync;
  const [isOpening, setOpening] = useState(false);
  const [hasFailed, setFailed] = useState(false);
  const hasOpenedOnce = useRef(false);

  const open = useCallback(async () => {
    if (fileId === undefined) {
      setFailed(true);
      return;
    }
    setFailed(false);
    setOpening(true);
    try {
      const url = await requestUrl(fileId);
      await WebBrowser.openBrowserAsync(url);
    } catch {
      setFailed(true);
    } finally {
      setOpening(false);
    }
  }, [fileId, requestUrl]);

  useEffect(() => {
    if (isOnline && !hasOpenedOnce.current) {
      hasOpenedOnce.current = true;
      void open();
    }
  }, [isOnline, open]);

  return (
    <Screen isScrollable={false} contentStyle={styles.screen}>
      <HeaderBar
        title={route.params?.title ?? copy.tenancy.agreement.title}
        onBackPress={() => navigation.goBack()}
      />
      <View style={styles.body}>
        {isOpening ? (
          <View style={styles.centre}>
            <ActivityIndicator
              color={theme.colors.accent}
              accessibilityLabel={copy.tenancy.agreement.opening}
            />
            <AppText tone="secondary" align="center">
              {copy.tenancy.agreement.opening}
            </AppText>
          </View>
        ) : !isOnline ? (
          <ErrorState title={copy.tenancy.agreement.offline} />
        ) : hasFailed ? (
          <ErrorState
            title={copy.tenancy.agreement.failed}
            retryLabel={copy.common.tryAgain}
            onRetryPress={() => void open()}
          />
        ) : (
          <View style={styles.centre}>
            <Icon name="document" size={40} color={theme.colors.accent} />
            <AppText tone="secondary" align="center">
              {copy.tenancy.agreement.body}
            </AppText>
            <Button
              label={copy.tenancy.agreement.openAgain}
              variant="secondary"
              onPress={() => void open()}
            />
          </View>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // The same 16 pt above the header as on the scrolling screens.
  screen: { paddingTop: 16 },
  body: { flex: 1, justifyContent: "center" },
  centre: { alignItems: "stretch", gap: 16, paddingHorizontal: 8 },
});
