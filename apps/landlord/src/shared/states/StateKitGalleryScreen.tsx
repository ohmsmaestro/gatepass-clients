import { AppError } from "@gatepass/api-client";
import {
  AppText,
  Button,
  ConfirmSheet,
  EmptyState,
  ErrorState,
  HeaderBar,
  OfflineBanner,
  Screen,
  SectionHeading,
  SkeletonGroup,
  SkeletonHero,
  SkeletonKeyValueCard,
  SkeletonListCard,
} from "@gatepass/mobile-ui";
import { useNavigation } from "@react-navigation/native";
import { type ReactNode, useState } from "react";
import { StyleSheet, View } from "react-native";
import { copy } from "../copy/en";
import { LoadFailedState } from "./LoadFailedState";
import { StaleDataBanner } from "./StaleDataBanner";

/** The route of the gallery; mounted by the design-preview navigator only. */
export const STATE_KIT_GALLERY_ROUTE_NAME = "StateKitGallery";

/** When the "saved" data of the examples was fetched: 2:14 pm today. */
function exampleSavedAt(): number {
  const savedAt = new Date();
  savedAt.setHours(14, 14, 0, 0);
  return savedAt.getTime();
}

const EXAMPLE_TRACE_ID = "4f1c2a9b7d3e6058";

const offlineError = new AppError({
  code: "NETWORK_OFFLINE",
  message: copy.states.offlineNothingSavedBody,
});
const serverError = new AppError({
  code: "UNEXPECTED_ERROR",
  status: 500,
  message: copy.states.errorBody,
  traceId: EXAMPLE_TRACE_ID,
});
const notFoundError = new AppError({
  code: "NOT_FOUND",
  status: 404,
  message: copy.states.notFound,
});
const accessDeniedError = new AppError({
  code: "ACCESS_DENIED",
  status: 403,
  message: copy.states.accessDenied,
});

function doNothing(): void {
  // The gallery is static: its buttons show their look, not a behaviour.
}

/**
 * Every state the design does not draw, on one screen, for the one-off
 * Design review of the kit (TICKETS LND-115; it stands in for a Storybook
 * link). Static: no request is made and nothing is saved. It exists in
 * development builds started with `EXPO_PUBLIC_DESIGN_PREVIEW=true` and
 * is opened with the "States" button beside "Routes".
 */
export function StateKitGalleryScreen() {
  const navigation = useNavigation();
  const [isDiscardSheetOpen, setIsDiscardSheetOpen] = useState(false);
  const gallery = copy.developer.stateKit;
  return (
    <Screen>
      <HeaderBar
        title={gallery.title}
        onBackPress={() => navigation.goBack()}
        backAccessibilityLabel={copy.common.back}
      />
      <AppText variant="meta" tone="secondary">
        {gallery.introduction}
      </AppText>

      <GallerySection title={gallery.loading}>
        <SkeletonGroup accessibilityLabel={copy.states.loading}>
          <SkeletonHero />
          <SkeletonListCard rowCount={3} />
          <SkeletonKeyValueCard rowCount={3} />
        </SkeletonGroup>
      </GallerySection>

      <GallerySection title={gallery.empty}>
        <EmptyState
          icon="document"
          title={copy.s135.emptyTitle}
          body={copy.s135.emptyBody}
        />
        <EmptyState
          icon="document"
          title={copy.s135.emptyTitle}
          body={copy.s135.emptyBody}
          action={{ label: copy.common.tryAgain, onPress: doNothing }}
        />
        <EmptyState
          variant="inline"
          title={copy.s135.emptyMonth(gallery.exampleMonth)}
        />
      </GallerySection>

      <GallerySection title={gallery.error}>
        <LoadFailedState error={serverError} onRetryPress={doNothing} />
        <LoadFailedState
          error={serverError}
          onRetryPress={doNothing}
          isRetrying
        />
        <LoadFailedState error={notFoundError} onRetryPress={doNothing} />
        <LoadFailedState error={accessDeniedError} onRetryPress={doNothing} />
        <ErrorState
          title={copy.states.errorTitle}
          body={copy.states.writeTimedOut}
          retryLabel={copy.common.tryAgain}
          onRetryPress={doNothing}
        />
      </GallerySection>

      <GallerySection title={gallery.offline}>
        <LoadFailedState error={offlineError} onRetryPress={doNothing} />
        <StaleDataBanner
          error={offlineError}
          dataUpdatedAt={exampleSavedAt()}
          onRetryPress={doNothing}
        />
        <StaleDataBanner
          error={serverError}
          dataUpdatedAt={exampleSavedAt()}
          onRetryPress={doNothing}
        />
        <OfflineBanner message={copy.states.changedWhileAway} />
        <View style={styles.disabledWrite}>
          <Button label={gallery.exampleSave} disabled onPress={doNothing} />
          {/* The live notice shows only while the phone is offline. */}
          <AppText variant="meta" tone="secondary" align="center">
            {copy.states.offlineWriteHelper}
          </AppText>
        </View>
      </GallerySection>

      <GallerySection title={gallery.confirm}>
        <Button
          label={gallery.openDiscard}
          variant="secondary"
          onPress={() => setIsDiscardSheetOpen(true)}
        />
      </GallerySection>

      <ConfirmSheet
        isOpen={isDiscardSheetOpen}
        onClose={() => setIsDiscardSheetOpen(false)}
        title={copy.states.discardTitle}
        confirmLabel={copy.states.discard}
        cancelLabel={copy.states.keepEditing}
        onConfirm={() => setIsDiscardSheetOpen(false)}
        isDestructive
      />
    </Screen>
  );
}

function GallerySection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <SectionHeading title={title} />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12, marginTop: 24 },
  disabledWrite: { gap: 8 },
});
