import { useCallback, useRef, useState } from "react";
import type { EndTenancyDeduction } from "../model/endTenancyForm";

interface DeductionEntry {
  label: string;
  amountKobo: number;
}

/**
 * The deductions being edited on 124 and in "Edit deductions" on 118: rows
 * can be added, changed in place, removed, or replaced by a saved list.
 * Each row gets a local id that only orders and keys it.
 */
export function useDeductionList() {
  const [deductions, setDeductions] = useState<EndTenancyDeduction[]>([]);
  const nextDeductionNumber = useRef(1);

  const withLocalId = useCallback(
    (deduction: DeductionEntry): EndTenancyDeduction => {
      const localId = `deduction-${nextDeductionNumber.current}`;
      nextDeductionNumber.current += 1;
      return { localId, ...deduction };
    },
    [],
  );

  const addDeduction = useCallback(
    (deduction: DeductionEntry) => {
      const addedDeduction = withLocalId(deduction);
      setDeductions((currentDeductions) => [
        ...currentDeductions,
        addedDeduction,
      ]);
    },
    [withLocalId],
  );

  const updateDeduction = useCallback(
    (localId: string, deduction: DeductionEntry) => {
      setDeductions((currentDeductions) =>
        currentDeductions.map((currentDeduction) =>
          currentDeduction.localId === localId
            ? { localId, ...deduction }
            : currentDeduction,
        ),
      );
    },
    [],
  );

  const removeDeduction = useCallback((localId: string) => {
    setDeductions((currentDeductions) =>
      currentDeductions.filter((deduction) => deduction.localId !== localId),
    );
  }, []);

  const replaceDeductions = useCallback(
    (savedDeductions: readonly DeductionEntry[]) => {
      setDeductions(savedDeductions.map(withLocalId));
    },
    [withLocalId],
  );

  return {
    deductions,
    addDeduction,
    updateDeduction,
    removeDeduction,
    replaceDeductions,
  };
}
