import type { PublicStatus } from "@/api/interfaces/public";
import type { StatusTone } from "./status";

export interface SystemStatusSummary {
  tone: StatusTone;
  label: string;
}

/** One line for the whole system: the worst component decides it. */
export function summarizeSystemStatus(
  publicStatus: PublicStatus,
): SystemStatusSummary {
  const componentStatuses = publicStatus.components.map(
    (statusComponent) => statusComponent.status,
  );
  if (componentStatuses.includes("DOWN")) {
    return { tone: "danger", label: "Some services are down" };
  }
  if (componentStatuses.includes("DEGRADED") || !publicStatus.ok) {
    return { tone: "warning", label: "Some services are slow" };
  }
  return { tone: "success", label: "All systems working" };
}
