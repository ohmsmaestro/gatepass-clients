import type {
  Gate,
  ServiceChargeBand,
  Street,
} from "@/api/interfaces/settings";
import { formatAmount } from "./format";

export interface SelectOption {
  value: string;
  label: string;
}

/** Active gates as select options: "Gate 1". */
export function gateOptions(gates: Gate[]): SelectOption[] {
  return gates
    .filter((gate) => gate.status === "ACTIVE")
    .map((gate) => ({ value: gate.id, label: gate.name }));
}

export function streetOptions(streets: Street[]): SelectOption[] {
  return streets.map((street) => ({ value: street.id, label: street.name }));
}

/** "Standard · ₦75,000 a quarter" */
export function bandOptions(
  serviceChargeBands: ServiceChargeBand[],
): SelectOption[] {
  return serviceChargeBands.map((serviceChargeBand) => ({
    value: serviceChargeBand.id,
    label: `${serviceChargeBand.name} · ${formatAmount(serviceChargeBand.amountKobo)} a quarter`,
  }));
}
