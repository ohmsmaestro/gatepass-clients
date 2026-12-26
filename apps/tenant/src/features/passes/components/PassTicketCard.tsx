import {
  AppText,
  CodeText,
  StatusPill,
  ThemeProvider,
  useTheme,
} from "@gatepass/mobile-ui";
import { QrCode } from "@gatepass/mobile-ui/qr";
import { coreColors, lineColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import {
  type Pass,
  passCardStatusChip,
  passDisplayName,
  passEntriesLeft,
  passGateCode,
  passValidityRange,
} from "../model/passView";

interface PassTicketCardProps {
  pass: Pass;
  estateName: string;
  unitLabel: string;
  /** First name of the tenant the guest is visiting. */
  hostFirstName: string;
  /** "Waiting" replaces the status chip while a pass made offline has not synced. */
  isWaiting?: boolean;
  hasCopiedCode: boolean;
  onCopyCodePress: () => void;
}

const NOTCH_EDGE = 22;
const QR_EDGE = 196;

/**
 * Ticket-style pass card of 20: eyebrow, name, who is visited, status
 * chip, the QR of the signed token, a perforation, the gate code with
 * "Copy" and the Valid / Entries / People footer. Drawn in the light
 * scheme on the dark screen so the QR keeps its contrast.
 */
export function PassTicketCard(props: PassTicketCardProps) {
  return (
    <ThemeProvider scheme="light">
      <TicketFrame {...props} />
    </ThemeProvider>
  );
}

function TicketFrame({
  pass,
  estateName,
  unitLabel,
  hostFirstName,
  isWaiting = false,
  hasCopiedCode,
  onCopyCodePress,
}: PassTicketCardProps) {
  const theme = useTheme();
  const displayName = passDisplayName(pass);
  const typePass = copy.passes.typePass[pass.type];
  const statusChip = isWaiting
    ? ({ label: copy.passes.status.waiting, tone: "check" } as const)
    : passCardStatusChip(pass);
  const gateCode = passGateCode(pass);
  // The QR carries the signed token; the public code is the fallback the
  // gate can still look up when the token was not sent.
  const qrValue = pass.token ?? pass.publicCode;

  return (
    <View
      accessibilityLabel={copy.passes.share.cardLabel(typePass, displayName)}
      style={[
        styles.ticket,
        {
          borderRadius: theme.radii.hero,
          backgroundColor: theme.colors.surface,
        },
      ]}
    >
      <View style={styles.top}>
        <View style={styles.heading}>
          <View style={styles.headingWords}>
            <AppText variant="eyebrow" tone="secondary">
              {copy.passes.share.eyebrow(typePass, estateName).toUpperCase()}
            </AppText>
            <AppText variant="heading">{displayName}</AppText>
            <AppText variant="bodySmall" tone="secondary">
              {copy.passes.share.visiting(hostFirstName, unitLabel)}
            </AppText>
          </View>
          <StatusPill tone={statusChip.tone} label={statusChip.label} />
        </View>
        {qrValue ? (
          <View style={styles.qr}>
            <QrCode
              value={qrValue}
              size={QR_EDGE}
              accessibilityLabel={copy.passes.qrLabel}
            />
          </View>
        ) : null}
      </View>
      <View style={styles.perforation}>
        <View style={[styles.notch, styles.notchLeft]} />
        <View
          style={[styles.dashes, { borderColor: lineColors.dashed }]}
        />
        <View style={[styles.notch, styles.notchRight]} />
      </View>
      <View style={styles.bottom}>
        <View style={styles.codeRow}>
          <View style={styles.codeWords}>
            <AppText variant="meta" tone="secondary">
              {copy.passes.gateCodeLabel}
            </AppText>
            <CodeText code={gateCode ?? copy.passes.noCode} />
          </View>
          {gateCode ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                hasCopiedCode
                  ? copy.passes.share.copied
                  : copy.passes.share.copyCodeLabel
              }
              accessibilityLiveRegion="polite"
              hitSlop={8}
              onPress={onCopyCodePress}
              style={[
                styles.copy,
                {
                  borderRadius: theme.radii.pill,
                  borderColor: hasCopiedCode
                    ? theme.colors.status.allow.solid
                    : theme.colors.border,
                  backgroundColor: hasCopiedCode
                    ? theme.colors.status.allow.background
                    : theme.colors.surface,
                },
              ]}
            >
              <AppText
                variant="label"
                tone={hasCopiedCode ? "allow" : "primary"}
              >
                {hasCopiedCode
                  ? copy.passes.share.copied
                  : copy.passes.share.copy}
              </AppText>
            </Pressable>
          ) : null}
        </View>
        <View
          style={[styles.footer, { borderTopColor: theme.colors.hairline }]}
        >
          <FooterCell
            label={copy.passes.share.validLabel}
            value={passValidityRange(pass)}
            isWide
          />
          <FooterCell
            label={copy.passes.share.entriesLabel}
            value={passEntriesLeft(pass)}
          />
          <FooterCell
            label={copy.passes.share.peopleLabel}
            value={String(pass.partySize)}
          />
        </View>
      </View>
    </View>
  );
}

function FooterCell({
  label,
  value,
  isWide = false,
}: {
  label: string;
  value: string;
  isWide?: boolean;
}) {
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={isWide ? styles.wideCell : styles.cell}
    >
      <AppText variant="meta" tone="secondary">
        {label}
      </AppText>
      <AppText variant="bodySmall" weight="bold">
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  ticket: { overflow: "hidden" },
  top: { padding: 20, gap: 16 },
  heading: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  headingWords: { flex: 1, gap: 2 },
  qr: { alignItems: "center" },
  perforation: {
    height: NOTCH_EDGE,
    flexDirection: "row",
    alignItems: "center",
  },
  // The notches take the colour of the dark screen behind the ticket.
  notch: {
    width: NOTCH_EDGE,
    height: NOTCH_EDGE,
    borderRadius: NOTCH_EDGE / 2,
    backgroundColor: coreColors.nightGreen,
  },
  notchLeft: { marginLeft: -NOTCH_EDGE / 2 },
  notchRight: { marginRight: -NOTCH_EDGE / 2 },
  dashes: {
    flex: 1,
    height: 0,
    marginHorizontal: 6,
    borderTopWidth: 1.5,
    borderStyle: "dashed",
  },
  bottom: { paddingHorizontal: 20, paddingBottom: 20, paddingTop: 8, gap: 14 },
  codeRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  codeWords: { flex: 1, gap: 2 },
  copy: {
    minHeight: 36,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  footer: {
    flexDirection: "row",
    gap: 12,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  cell: { flex: 1, gap: 2 },
  wideCell: { flex: 2, gap: 2 },
});
