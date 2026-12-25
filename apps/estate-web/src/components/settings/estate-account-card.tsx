/** 199 · Settings — Estate & gates (WebSettings.dc.html): the "Estate account" row. */
import { BuildingLibraryIcon } from "@heroicons/react/24/outline";
import type { ApiError } from "@/api/client/request";
import type { SettlementAccountResponse } from "@/api/interfaces/settings";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { formatDateTime, formatDayAndMonth } from "@/utils/functions/format";

interface EstateAccountCardProps {
  settlementAccount: SettlementAccountResponse | undefined;
  error: ApiError | null;
  onRetry: () => void;
  onChangeAccount: () => void;
}

/**
 * The account service charge and levies settle to: bank, last four digits,
 * the name check and "Change". Estate managers only; the platform refuses
 * every other role.
 */
const EstateAccountCard = ({
  settlementAccount,
  error,
  onRetry,
  onChangeAccount,
}: EstateAccountCardProps) => {
  if (!settlementAccount) {
    if (error && isAccessDeniedError(error)) {
      return <Callout variant="info">{NO_PERMISSION_MESSAGE}</Callout>;
    }
    return error ? (
      <ErrorState
        message="We couldn’t load the estate account."
        onRetry={onRetry}
      />
    ) : (
      <div role="status" className="flex items-center gap-3">
        <span className="sr-only">Loading the estate account</span>
        <Skeleton className="h-10 w-10" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-3 w-40" />
        </div>
      </div>
    );
  }

  const { account, hold } = settlementAccount;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 rounded-md border border-line px-4 py-3">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded bg-primary-100 text-primary-500">
          <BuildingLibraryIcon className="h-5 w-5" aria-hidden="true" />
        </span>
        {account ? (
          <>
            <div className="min-w-0 flex-1">
              <p className="text-base font-semibold text-content">
                {account.accountName} · {account.bankName}
              </p>
              <p className="text-sm text-content-secondary">
                <span className="font-figure">••• {account.last4}</span> ·{" "}
                {account.nameMatch === "MATCH"
                  ? `name matched ${formatDayAndMonth(account.activeFrom)}`
                  : "name doesn’t match"}
              </p>
            </div>
            {account.status === "VERIFIED" ? (
              <StatusBadge status="VERIFIED" tone="success" label="Verified" />
            ) : (
              <StatusBadge status="REPLACED" tone="neutral" label="Replaced" />
            )}
          </>
        ) : (
          <div className="min-w-0 flex-1">
            <p className="text-base font-semibold text-content">
              No estate account yet
            </p>
            <p className="text-sm text-content-secondary">
              Add one before you bill a levy.
            </p>
          </div>
        )}
        <Button variant="outline" dimension="md" onClick={onChangeAccount}>
          {account ? "Change" : "Add account"}
        </Button>
      </div>
      {hold ? (
        <Callout variant="warning">
          Settlements are paused until {formatDateTime(hold.endsAt)}.
        </Callout>
      ) : null}
    </div>
  );
};

export default EstateAccountCard;
