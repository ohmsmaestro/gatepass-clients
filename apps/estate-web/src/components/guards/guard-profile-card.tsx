/** 173 · Musa Abubakar — guard detail (WebGuardDetail.dc.html): "Profile". */
import type { GuardDetail } from "@/api/interfaces/guards";
import { Card, CardHeader } from "@/components/ui/card";
import { KeyValueList } from "@/components/ui/key-value-list";
import { TextButton } from "@/components/ui/text-link";
import {
  formatDate,
  formatDayAndMonth,
  formatPhone,
} from "@/utils/functions/format";
import { agencyLabel, guardRoleLabel } from "@/utils/functions/guards";

interface GuardProfileCardProps {
  guardDetail: GuardDetail;
  onEdit: () => void;
  /** Asks for a fresh setup code; offered while the PIN is not set. */
  onNewSetupCode: () => void;
  isIssuingSetupCode: boolean;
}

function noonOf(dayKey: string): string {
  return `${dayKey}T12:00:00+01:00`;
}

/**
 * The PIN as staff may know it: never the PIN itself, only whether it is
 * set ("Set · changed 3 Nov" when the platform says when), not set yet,
 * or reset and waiting for a new one.
 */
function pinLabel(guardDetail: GuardDetail): string {
  const { status } = guardDetail.guard;
  if (status === "SETUP_PENDING") {
    return "PIN not set";
  }
  if (status === "PIN_RESET") {
    return "Reset · waiting for new PIN";
  }
  const { pin } = guardDetail;
  if (pin && !pin.set) {
    return "PIN not set";
  }
  return pin?.changedAt
    ? `Set · changed ${formatDayAndMonth(pin.changedAt)}`
    : "Set";
}

/**
 * Phone (in full), role, agency or guarantor, the day the guard joined
 * and the state of their PIN. "Edit" opens the guard drawer; a guard who
 * has not created a PIN can be sent a new setup code.
 */
const GuardProfileCard = ({
  guardDetail,
  onEdit,
  onNewSetupCode,
  isIssuingSetupCode,
}: GuardProfileCardProps) => {
  const { guard } = guardDetail;

  return (
    <Card>
      <CardHeader
        title="Profile"
        action={
          <TextButton onClick={onEdit} className="text-base">
            Edit
          </TextButton>
        }
      />
      <KeyValueList
        className="-mt-2.5"
        items={[
          {
            label: "Phone",
            value: (
              <span className="font-figure tabular-nums">
                {formatPhone(guard.phone)}
              </span>
            ),
          },
          { label: "Role", value: guardRoleLabel(guard.role) },
          { label: "Agency", value: agencyLabel(guard) },
          { label: "Joined", value: formatDate(noonOf(guard.joinedOn)) },
          {
            label: "PIN",
            value: (
              <>
                {pinLabel(guardDetail)}
                {guard.status === "SETUP_PENDING" ? (
                  <TextButton
                    onClick={onNewSetupCode}
                    disabled={isIssuingSetupCode}
                    className="mt-0.5 block text-sm"
                  >
                    New setup code
                  </TextButton>
                ) : null}
              </>
            ),
          },
        ]}
      />
    </Card>
  );
};

export default GuardProfileCard;
