import { Icon, initialsOf } from "@gatepass/mobile-ui";
import { View } from "react-native";
import { copy } from "../../../i18n/en";
import {
  NoteStrip,
  PillAction,
  VerdictButton,
  VerdictHero,
  VisitorCard,
  verdictBackground,
  verdictStyles,
} from "../../../ui/verdict/VerdictLayout";
import { VerdictScreen } from "../../verdict/components/VerdictScreen";

interface WalkInApprovedProps {
  approverFirstName: string;
  visitorName: string;
  purposeLabel: string;
  hostName: string;
  unitLabel: string;
  plate: string | null;
  /** A watchlist warning the resident said to let in. */
  warningText: string | null;
  failureText: string | null;
  isSaving: boolean;
  onClose: () => void;
  onPlatePress: () => void;
  onCheckInPress: () => void;
}

const HERO_ICON_DIAMETER = 64;

/**
 * The resident said yes: the Allow template of 75 with the walk-in's words
 * (GRD-155). "Check in" opens 83.
 */
export function WalkInApproved({
  approverFirstName,
  visitorName,
  purposeLabel,
  hostName,
  unitLabel,
  plate,
  warningText,
  failureText,
  isSaving,
  onClose,
  onPlatePress,
  onCheckInPress,
}: WalkInApprovedProps) {
  const visitorFirstName = visitorName.split(/\s+/)[0] ?? visitorName;
  return (
    <VerdictScreen
      tone="allow"
      closeIcon="close"
      closeLabel={copy.pass.backToScanner}
      onClose={onClose}
      footer={
        <>
          {failureText ? <NoteStrip tone="amber" text={failureText} /> : null}
          <VerdictButton
            tone="allow"
            label={copy.walkIn.checkIn}
            isLoading={isSaving}
            onPress={onCheckInPress}
          />
        </>
      }
    >
      <VerdictHero
        layout="left"
        iconDiameter={HERO_ICON_DIAMETER}
        isIconSolid
        icon={
          <Icon
            name="check"
            size={30}
            strokeWidth={3}
            color={verdictBackground("allow")}
          />
        }
        word={copy.result.allow}
        reason={copy.walkIn.approvedTitle(approverFirstName, visitorFirstName)}
      />
      <VisitorCard
        avatarText={initialsOf(visitorName)}
        name={visitorName}
        line={copy.walkIn.approvedLine(purposeLabel)}
        rows={[
          { label: copy.pass.host, value: hostName },
          { label: copy.pass.unit, value: unitLabel },
        ]}
      >
        {warningText ? (
          <NoteStrip tone="amber" icon="warning" text={warningText} />
        ) : null}
      </VisitorCard>
      <View style={verdictStyles.pair}>
        <PillAction
          label={plate ?? copy.walkIn.addPlate}
          isFilled={plate !== null}
          onPress={onPlatePress}
        />
      </View>
    </VerdictScreen>
  );
}
