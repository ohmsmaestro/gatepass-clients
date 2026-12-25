import { copy } from "../../../i18n/en";
import { VerdictButton } from "../../../ui/verdict/VerdictLayout";

interface WatchlistWarnActionsProps {
  onCallResident: () => void;
  onResidentSaysLetIn: () => void;
  onDeny: () => void;
  isDenying: boolean;
}

/**
 * The footer of an Allow screen while a watchlist `WARN` is open (GRD-153):
 * check-in is offered again only after "Resident says let in".
 */
export function WatchlistWarnActions({
  onCallResident,
  onResidentSaysLetIn,
  onDeny,
  isDenying,
}: WatchlistWarnActionsProps) {
  return (
    <>
      <VerdictButton
        tone="allow"
        label={copy.watchlist.callResident}
        onPress={onCallResident}
      />
      <VerdictButton
        tone="allow"
        kind="outline"
        label={copy.watchlist.residentSaysLetIn}
        onPress={onResidentSaysLetIn}
      />
      <VerdictButton
        tone="allow"
        kind="dark"
        label={copy.watchlist.denyEntry}
        isLoading={isDenying}
        onPress={onDeny}
      />
    </>
  );
}
