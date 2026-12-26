// 44 · Confirm a payment (ConfirmCash.dc.html)
import { formatDate, formatNaira } from "@gatepass/core";
import {
  AppText,
  Avatar,
  Banner,
  Button,
  Card,
  ErrorState,
  Footnote,
  HeaderBar,
  Icon,
  IconButton,
  KeyValueRows,
  MoneyText,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonKeyValueCard,
  initialsOf,
  useTheme,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { Image, Modal, StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import type { OffAppPayment } from "../api/disputesApi";
import {
  useConfirmOffAppPayment,
  useFileUrl,
  useOffAppPayment,
} from "../hooks/useOffAppPayments";

const RECEIPT_PHOTO_HEIGHT = 140;

/**
 * A payment the landlord (or caretaker) recorded outside the app, waiting
 * for the tenant's word. "Yes, I paid this" puts it in the shared ledger
 * and goes to 45; "No, that's not right" opens the report form (42), and
 * nothing changes on the ledger. A record that was answered or removed
 * shows that instead of the buttons.
 */
export function ConfirmCash() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"ConfirmCash">();
  const offAppPaymentId = route.params.offAppPaymentId;
  const isOnline = useIsOnline();
  const cashCopy = copy.disputes.confirmCash;
  const offAppPaymentQuery = useOffAppPayment(offAppPaymentId);
  const confirmOffAppPayment = useConfirmOffAppPayment();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hasBeenAnswered, setHasBeenAnswered] = useState(false);
  const offAppPayment = offAppPaymentQuery.data;

  function viewLedger() {
    navigation.popToTop();
    navigation.navigate("MainTabs", { screen: "Payments" });
  }

  function confirm(recordedPayment: OffAppPayment) {
    setErrorMessage(null);
    confirmOffAppPayment.mutate(recordedPayment.id, {
      onSuccess() {
        navigation.replace("CashConfirmed", {
          amountKobo: recordedPayment.amountKobo,
          method: recordedPayment.method,
          balanceAfterKobo: recordedPayment.balanceAfterKobo,
          label: recordedPayment.label,
        });
      },
      onError(thrownValue) {
        const appError = toAppError(thrownValue);
        if (appError.code === "OFFAPP_ALREADY_ANSWERED") {
          setHasBeenAnswered(true);
          void offAppPaymentQuery.refetch();
          return;
        }
        setErrorMessage(generalErrorMessage(appError));
      },
    });
  }

  function reject(recordedPayment: OffAppPayment) {
    navigation.navigate("Dispute", {
      subjectType: "OFF_APP_PAYMENT",
      subjectId: recordedPayment.id,
      title: recordedPayment.label,
      amountKobo: recordedPayment.amountKobo,
      paidOn: recordedPayment.receivedOn,
    });
  }

  const header = (
    <HeaderBar
      title={cashCopy.title}
      backAccessibilityLabel={copy.common.back}
      onBackPress={navigation.goBack}
    />
  );

  if (offAppPayment === undefined) {
    return (
      <Screen>
        {header}
        {offAppPaymentQuery.isError ? (
          <LoadFailedState
            error={offAppPaymentQuery.error}
            title={cashCopy.loadFailedTitle}
            onRetryPress={() => void offAppPaymentQuery.refetch()}
            isRetrying={offAppPaymentQuery.isRefetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={cashCopy.loading}>
            <SkeletonBlock height={48} />
            <SkeletonKeyValueCard rowCount={4} />
            <SkeletonBlock height={40} />
          </SkeletonGroup>
        )}
      </Screen>
    );
  }

  if (offAppPayment.status === "WITHDRAWN") {
    return (
      <Screen>
        {header}
        <ErrorState title={cashCopy.removed(offAppPayment.recordedByName)} />
      </Screen>
    );
  }

  const isAwaitingAnswer =
    offAppPayment.status === "AWAITING_TENANT" && !hasBeenAnswered;

  return (
    <Screen
      footer={
        isAwaitingAnswer ? (
          <View style={styles.footer}>
            <Button
              label={isOnline ? cashCopy.confirm : cashCopy.needsInternet}
              disabled={!isOnline}
              isLoading={confirmOffAppPayment.isPending}
              onPress={() => confirm(offAppPayment)}
            />
            <Button
              variant="secondary"
              label={cashCopy.reject}
              disabled={!isOnline || confirmOffAppPayment.isPending}
              onPress={() => reject(offAppPayment)}
            />
          </View>
        ) : (
          <Button label={cashCopy.viewLedger} onPress={viewLedger} />
        )
      }
    >
      {header}
      <View style={styles.content}>
        <View style={styles.recordedBy}>
          <Avatar
            initials={initialsOf(offAppPayment.recordedByName)}
            dimension="small"
          />
          <View style={styles.recordedByText}>
            <AppText weight="bold">
              {cashCopy.recordedPayment(offAppPayment.recordedByName)}
            </AppText>
            <AppText variant="bodySmall" tone="secondary">
              {cashCopy.didYouPay}
            </AppText>
          </View>
        </View>
        {!isAwaitingAnswer ? (
          <Banner tone="check" message={cashCopy.alreadyAnswered} />
        ) : null}
        <Card>
          <View style={styles.amount}>
            <MoneyText
              amountKobo={offAppPayment.amountKobo}
              dimension="large"
              accessibilityLabel={formatNaira(offAppPayment.amountKobo)}
            />
            <AppText variant="bodySmall" tone="secondary">
              {cashCopy.methodAndDate(
                cashCopy.methods[offAppPayment.method],
                formatDate(offAppPayment.receivedOn),
              )}
            </AppText>
          </View>
          <KeyValueRows
            rows={[
              { label: cashCopy.forLabel, value: offAppPayment.label },
              {
                label: cashCopy.balanceAfter,
                value: formatNaira(offAppPayment.balanceAfterKobo),
                isNumeric: true,
              },
            ]}
          />
          {offAppPayment.proofUrl || offAppPayment.proofFileId ? (
            <ReceiptPhoto
              proofUrl={offAppPayment.proofUrl}
              fileId={offAppPayment.proofFileId}
              caption={
                offAppPayment.recordedAs === "CARETAKER"
                  ? cashCopy.receiptPhotoFromCaretaker
                  : cashCopy.receiptPhotoFromLandlord
              }
            />
          ) : null}
        </Card>
        {isAwaitingAnswer ? (
          <Footnote icon="info">{cashCopy.caution}</Footnote>
        ) : null}
        {errorMessage !== null ? (
          <Banner
            tone="deny"
            variant="row"
            announce="alert"
            message={errorMessage}
          />
        ) : null}
      </View>
    </Screen>
  );
}

interface ReceiptPhotoProps {
  /** The record's own short-lived link to the photo. */
  proofUrl?: string;
  /** Read through `GET /tenant/files/{id}` only when the record has no link. */
  fileId?: string;
  /** "Receipt photo from landlord". */
  caption: string;
}

/** The landlord's receipt photo: a tile in the card that opens the photo full screen. */
function ReceiptPhoto({ proofUrl, fileId, caption }: ReceiptPhotoProps) {
  const theme = useTheme();
  const cashCopy = copy.disputes.confirmCash;
  // The landlord's file is not the tenant's to read by id; the record
  // carries the link.
  const photoUrlQuery = useFileUrl(proofUrl ? undefined : fileId);
  const [isOpen, setOpen] = useState(false);
  const photoUrl = proofUrl || photoUrlQuery.data;

  return (
    <View style={styles.photoBlock}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          photoUrl ? cashCopy.openPhoto : cashCopy.photoUnavailable
        }
        onPress={() => {
          if (photoUrl) {
            setOpen(true);
          } else if (photoUrlQuery.isError) {
            void photoUrlQuery.refetch();
          }
        }}
        style={[
          styles.photoTile,
          {
            borderRadius: theme.radii.field,
            backgroundColor: theme.colors.surfaceAlternate,
          },
        ]}
      >
        {photoUrl ? (
          <Image
            source={{ uri: photoUrl }}
            resizeMode="cover"
            style={styles.photoImage}
          />
        ) : (
          <Icon
            name="image"
            size={theme.sizes.icon}
            color={theme.colors.textSecondary}
          />
        )}
      </Pressable>
      <AppText variant="meta" tone="secondary">
        {photoUrlQuery.isError ? cashCopy.photoUnavailable : caption}
      </AppText>
      <Modal
        visible={isOpen}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <SafeAreaView
          style={[styles.viewer, { backgroundColor: theme.colors.background }]}
        >
          <View style={styles.viewerClose}>
            <IconButton
              icon="close"
              accessibilityLabel={cashCopy.closePhoto}
              onPress={() => setOpen(false)}
            />
          </View>
          {photoUrl ? (
            <Image
              source={{ uri: photoUrl }}
              resizeMode="contain"
              accessibilityLabel={caption}
              style={styles.viewerImage}
            />
          ) : null}
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingBottom: 16 },
  footer: { gap: 8 },
  recordedBy: { flexDirection: "row", alignItems: "center", gap: 12 },
  recordedByText: { flex: 1, gap: 2 },
  amount: { gap: 4, paddingBottom: 8 },
  photoBlock: { gap: 6, paddingTop: 12 },
  photoTile: {
    height: RECEIPT_PHOTO_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  photoImage: { width: "100%", height: "100%" },
  viewer: { flex: 1 },
  viewerClose: { alignItems: "flex-end", padding: 8 },
  viewerImage: { flex: 1 },
});
