import { useApiClient } from "@gatepass/mobile-shell";
import { useCallback, useEffect, useRef, useState } from "react";
import { Keyboard } from "react-native";
import { toAppError } from "../../../shared/api/errors";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import {
  type AccountResolution,
  resolutionFromError,
} from "../model/accountResolution";
import { analytics } from "../../../shared/analytics/analytics";

const RESOLVE_DEBOUNCE_MILLISECONDS = 400;

interface AccountResolutionInput {
  bankCode: string;
  /** Ten digits, or `null` while the number is incomplete. */
  accountNumber: string | null;
}

/**
 * Looks up the account name (`POST /landlord/payout-account/resolve`) and
 * compares it with the verified legal name. It runs 400 ms after the last
 * change, only with a bank and exactly ten digits, and an answer for an
 * older bank or number is discarded.
 */
export function useAccountResolution({
  bankCode,
  accountNumber,
}: AccountResolutionInput) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  const [resolution, setResolution] = useState<AccountResolution>({
    kind: "idle",
  });
  const [retryCount, setRetryCount] = useState(0);
  const latestRequest = useRef(0);

  useEffect(() => {
    latestRequest.current += 1;
    const requestNumber = latestRequest.current;
    if (bankCode.length === 0 || accountNumber === null) {
      setResolution({ kind: "idle" });
      return undefined;
    }
    setResolution({ kind: "checking" });
    // The number is complete: the keyboard goes away, so "Checking…" and
    // the name that comes back are not hidden under it.
    Keyboard.dismiss();
    const debounceTimer = setTimeout(() => {
      void (async () => {
        let nextResolution: AccountResolution;
        try {
          const { data: resolvedAccount } = await apiClient.POST(
            "/landlord/payout-account/resolve",
            {
              params: {
                header: requireLandlordProfileHeader(landlordProfileId),
              },
              body: { bankCode, accountNumber },
            },
          );
          if (!resolvedAccount) {
            throw new Error("The account answer was empty.");
          }
          nextResolution = {
            kind: resolvedAccount.nameMatch === "MATCH" ? "match" : "mismatch",
            accountName: resolvedAccount.accountName,
          };
        } catch (thrownValue) {
          nextResolution = resolutionFromError(toAppError(thrownValue));
        }
        // A newer bank or number has been entered since: drop this answer.
        if (latestRequest.current === requestNumber) {
          if (
            nextResolution.kind === "match" ||
            nextResolution.kind === "mismatch"
          ) {
            analytics.track("lnd_payout_resolve_result", {
              match: nextResolution.kind === "match",
            });
          }
          setResolution(nextResolution);
        }
      })();
    }, RESOLVE_DEBOUNCE_MILLISECONDS);
    return () => clearTimeout(debounceTimer);
  }, [apiClient, landlordProfileId, bankCode, accountNumber, retryCount]);

  const retry = useCallback(
    () => setRetryCount((currentCount) => currentCount + 1),
    [],
  );
  /** The save answered `ACCOUNT_NAME_MISMATCH`: show it in the status row. */
  const markMismatch = useCallback(
    (accountName: string, expectedName?: string) =>
      setResolution({ kind: "mismatch", accountName, expectedName }),
    [],
  );

  return { resolution, retry, markMismatch };
}
