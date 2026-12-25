// Not designed (G-15) · Legal document (TEN-209)
import { formatDate } from "@gatepass/core";
import {
  AppText,
  ErrorState,
  HeaderBar,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
} from "@gatepass/mobile-ui";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { toAppError } from "../../../lib/errors";
import { useLegalDocument } from "../hooks/useLegalDocument";
import {
  type LegalBlock,
  type LegalSpan,
  parseLegalMarkdown,
} from "../model/legalDocument";

const SKELETON_LINE_WIDTHS = [
  "100%",
  "92%",
  "97%",
  "60%",
  "100%",
  "88%",
] as const;

function renderSpans(spans: readonly LegalSpan[]) {
  return spans.map((span, spanPosition) =>
    span.isBold ? (
      <AppText key={spanPosition} variant="bodySmall" weight="bold">
        {span.text}
      </AppText>
    ) : (
      span.text
    ),
  );
}

function LegalBlockView({ block }: { block: LegalBlock }) {
  if (block.kind === "heading") {
    return (
      <AppText
        variant={block.level === 1 ? "heading" : "body"}
        weight="bold"
        accessibilityRole="header"
        style={styles.heading}
      >
        {block.spans.map((span) => span.text).join("")}
      </AppText>
    );
  }
  if (block.kind === "listItem") {
    return (
      <View style={styles.listItem}>
        <AppText variant="bodySmall" tone="secondary" style={styles.marker}>
          {block.marker}
        </AppText>
        <AppText variant="bodySmall" style={styles.listText}>
          {renderSpans(block.spans)}
        </AppText>
      </View>
    );
  }
  return <AppText variant="bodySmall">{renderSpans(block.spans)}</AppText>;
}

/**
 * The Terms or the Privacy notice, read inside the app from
 * `GET /auth/legal/{type}`; works before sign-in. Under the title: the
 * version and the date it took effect. Offline with nothing read yet:
 * "Connect to read this."
 */
export function LegalDocument() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"LegalDocument">();
  const requestedType = route.params?.type ?? "TERMS";
  // The open-source list is the app's own; the platform has no such document.
  const isLicences = requestedType === "LICENCES";
  const documentType = isLicences ? "TERMS" : requestedType;
  const isOnline = useIsOnline();
  const documentQuery = useLegalDocument(isLicences ? undefined : documentType);
  const legalDocument = documentQuery.data;
  const blocks = useMemo(
    () => (legalDocument ? parseLegalMarkdown(legalDocument.bodyMd) : []),
    [legalDocument],
  );
  const isOfflineFailure =
    documentQuery.isError &&
    (!isOnline || toAppError(documentQuery.error).isNetworkError);

  if (isLicences) {
    return (
      <Screen>
        <HeaderBar
          title={copy.privacy.legal.licencesTitle}
          backAccessibilityLabel={copy.common.back}
          onBackPress={navigation.goBack}
        />
        <AppText variant="bodySmall" tone="secondary">
          {copy.privacy.legal.licencesUnavailable}
        </AppText>
      </Screen>
    );
  }

  return (
    <Screen>
      <HeaderBar
        title={
          legalDocument?.title ?? copy.privacy.legal.documents[documentType]
        }
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.goBack}
      />
      {legalDocument ? (
        <View style={styles.content}>
          <AppText variant="meta" tone="secondary">
            {copy.privacy.legal.versionLine(
              legalDocument.version,
              formatDate(legalDocument.effectiveAt),
            )}
          </AppText>
          {blocks.map((block, blockPosition) => (
            <LegalBlockView key={blockPosition} block={block} />
          ))}
        </View>
      ) : isOfflineFailure ? (
        <ErrorState
          title={copy.privacy.legal.offline}
          retryLabel={copy.common.tryAgain}
          onRetryPress={() => void documentQuery.refetch()}
          isRetrying={documentQuery.isRefetching}
        />
      ) : documentQuery.isError ? (
        <LoadFailedState
          error={documentQuery.error}
          title={copy.privacy.legal.loadFailedTitle}
          onRetryPress={() => void documentQuery.refetch()}
          isRetrying={documentQuery.isRefetching}
        />
      ) : (
        <SkeletonGroup accessibilityLabel={copy.privacy.legal.loadingLabel}>
          <View style={styles.content}>
            {SKELETON_LINE_WIDTHS.map((lineWidth, linePosition) => (
              <SkeletonBlock
                key={linePosition}
                height={14}
                width={lineWidth}
              />
            ))}
          </View>
        </SkeletonGroup>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, paddingBottom: 32 },
  heading: { marginTop: 8 },
  listItem: { flexDirection: "row", gap: 8 },
  marker: { minWidth: 16 },
  listText: { flex: 1 },
});
