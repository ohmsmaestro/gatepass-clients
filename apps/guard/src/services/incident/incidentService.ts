import type { Schema } from "@gatepass/api-client";
import { getGateDatabase } from "../../data/db/gateDatabaseHandle";
import { attachMedia } from "../../data/repositories/gateDesk";
import {
  addToShiftCounter,
  insertShiftLog,
} from "../../data/repositories/gateWrites";
import { outboxRepository } from "../../data/repositories/outboxRepository";
import { copy } from "../../i18n/en";
import { createGateId, currentGateActor } from "../gate/gateService";
import { OUTBOX_PATHS } from "../sync/outboxSenders";
import { requestSyncWithin } from "../sync/syncEngine";

/** The six types of 90 · Report incident, as the platform names them. */
export type IncidentType =
  | "REFUSED_ID"
  | "FORCED_ENTRY"
  | "SUSPICIOUS"
  | "FIGHT_THREAT"
  | "DAMAGE"
  | "OTHER";

export const INCIDENT_TYPES: readonly IncidentType[] = [
  "REFUSED_ID",
  "FORCED_ENTRY",
  "SUSPICIOUS",
  "FIGHT_THREAT",
  "DAMAGE",
  "OTHER",
];

export const INCIDENT_DESCRIPTION_MAXIMUM_LENGTH = 500;

export interface IncidentReport {
  type: IncidentType;
  involved: string;
  description: string;
  photoMediaId: string | null;
  voiceMediaId: string | null;
  visitId: string | null;
}

/** What 91 · Incident sent shows; a plain value so it can be a route parameter. */
export interface IncidentSentSummary {
  type: IncidentType;
  /** `INC-0412`; `null` while the report waits for signal. */
  reference: string | null;
  reportedAtMilliseconds: number;
}

/** How long 90 waits for the platform's case number before showing "saved". */
const SEND_BUDGET_MILLISECONDS = 6_000;

/**
 * "Send to estate office": the queued `POST /guard/incidents`, its
 * attachments, the "Incidents" counter and the log row commit together, so
 * the report exists with or without signal. One sync cycle is then given a
 * few seconds to deliver it; the case number is known only after that.
 * Resolves `null` when the report could not be saved.
 */
export async function reportIncident(
  report: IncidentReport,
): Promise<IncidentSentSummary | null> {
  const gateDatabase = getGateDatabase();
  const actor = currentGateActor();
  if (gateDatabase === null || actor === null) {
    return null;
  }
  const requestId = await createGateId();
  const involved = report.involved.trim();
  const description = report.description
    .trim()
    .slice(0, INCIDENT_DESCRIPTION_MAXIMUM_LENGTH);
  try {
    await gateDatabase.transaction(async (transaction) => {
      await outboxRepository.enqueueRequest(transaction, {
        id: requestId,
        method: "POST",
        path: OUTBOX_PATHS.incident,
        body: {
          type: report.type,
          ...(involved === "" ? {} : { involved }),
          ...(description === "" ? {} : { description }),
          ...(report.visitId === null ? {} : { visitId: report.visitId }),
          ...(report.photoMediaId === null
            ? {}
            : { photoMediaId: report.photoMediaId }),
          ...(report.voiceMediaId === null
            ? {}
            : { voiceMediaId: report.voiceMediaId }),
        },
        dependsOn: [],
        label: copy.outbox.incident(copy.incident.types[report.type]),
        createdAt: new Date(actor.trustedNowMilliseconds).toISOString(),
      });
      // The attachments belong to the request: they upload just before it.
      for (const mediaId of [report.photoMediaId, report.voiceMediaId]) {
        if (mediaId !== null) {
          await attachMedia(transaction, mediaId, "REQUEST", requestId);
        }
      }
      await addToShiftCounter(transaction, "incidents");
      await insertShiftLog(transaction, {
        eventId: requestId,
        atMilliseconds: actor.trustedNowMilliseconds,
        kind: "INCIDENT",
        filter: "INCIDENTS",
        title: copy.shiftLog.incident(copy.incident.types[report.type]),
        detail: copy.shiftLog.incidentWaiting,
        guardId: actor.guardId,
        visitId: report.visitId,
        passId: null,
      });
    });
  } catch {
    return null;
  }

  await requestSyncWithin("afterAction", SEND_BUDGET_MILLISECONDS);
  const requestRows = await gateDatabase
    .transaction((transaction) =>
      transaction.query<{ state: string; result_json: string | null }>(
        "SELECT state, result_json FROM outbox_requests WHERE id = ?",
        [requestId],
      ),
    )
    .catch(() => []);
  let reference: string | null = null;
  if (requestRows[0]?.state === "ACCEPTED" && requestRows[0].result_json) {
    try {
      reference =
        (
          JSON.parse(
            requestRows[0].result_json,
          ) as Schema<"GuardReportIncidentResponse"> | null
        )?.reference ?? null;
    } catch {
      reference = null;
    }
  }
  return {
    type: report.type,
    reference,
    reportedAtMilliseconds: actor.trustedNowMilliseconds,
  };
}
