import type { Schema } from "@gatepass/api-client";
import { firstNameOf, formatRelativeDayAndTime, formatTime, lagosDayKey } from "@gatepass/core";
import { copy } from "../../../copy/en";
import { type PassDetail, passGuestFirstName } from "./passView";

export type PassActivity = Schema<"TenantPassActivity">;

/** One row of the activity list on 22. */
export interface ActivityRow {
  key: string;
  title: string;
  detail?: string;
  /** "2:14 pm" today, otherwise "Fri 25 Dec, 2:14 pm". */
  timeLabel: string;
  /** Dot colour: green check-in, amber extension, red revoke or denial. */
  tone: "allow" | "check" | "deny" | "neutral";
}

/** The gate photo of a check-in, when the activity carries one. */
export interface GatePhoto {
  fileId: string;
  gateName: string;
  guardName: string;
}

interface ActivityContext {
  unitLabel: string;
  guestFirstName: string;
  /** First name of the signed-in user, to say "By you". */
  viewerFullName: string;
}

function isByViewer(activity: PassActivity, context: ActivityContext): boolean {
  if (activity.actorType !== "TENANT" && activity.actorType !== "HOUSEHOLD_MEMBER") {
    return false;
  }
  return !activity.actorName || activity.actorName === context.viewerFullName;
}

function actorLine(activity: PassActivity, context: ActivityContext): string {
  if (isByViewer(activity, context)) {
    return copy.passes.detail.activity.byYou;
  }
  return activity.actorName
    ? copy.passes.detail.activity.by(firstNameOf(activity.actorName))
    : "";
}

function guardFirstName(activity: PassActivity): string {
  if (activity.meta.guardFirstName) {
    return firstNameOf(activity.meta.guardFirstName);
  }
  return activity.actorType === "GUARD" && activity.actorName
    ? firstNameOf(activity.actorName)
    : "";
}

function describeActivity(
  activity: PassActivity,
  context: ActivityContext,
): Pick<ActivityRow, "title" | "detail" | "tone"> {
  const activityCopy = copy.passes.detail.activity;
  const gateName = activity.meta.gateName ?? "";
  switch (activity.type) {
    case "CREATED":
      return {
        title: activityCopy.created,
        detail: activityCopy.createdDetail(context.unitLabel),
        tone: "neutral",
      };
    case "SHARED": {
      const title =
        activity.channel === "WHATSAPP" || activity.channel === "SMS"
          ? activityCopy.shared(activityCopy.channel[activity.channel])
          : activity.channel === "COPY_LINK"
            ? activityCopy.sharedLink
            : activityCopy.sharedOther;
      return { title, detail: actorLine(activity, context), tone: "neutral" };
    }
    case "OPENED":
      return {
        title: activityCopy.opened(context.guestFirstName),
        detail: activityCopy.openedDetail,
        tone: "neutral",
      };
    case "CHECKED_IN": {
      const guardName = guardFirstName(activity);
      // `photoTaken` says whether the gate took a photo that is still
      // kept; an answer without it falls back to the file's presence.
      const wasPhotoTaken =
        activity.meta.photoTaken ?? activity.meta.photoFileId !== undefined;
      return {
        title: activityCopy.checkedIn(gateName),
        detail: guardName
          ? activityCopy.verifiedBy(guardName, wasPhotoTaken)
          : wasPhotoTaken
            ? activityCopy.photoTaken
            : undefined,
        tone: "allow",
      };
    }
    case "CHECKED_OUT":
      return { title: activityCopy.checkedOut(gateName), tone: "neutral" };
    case "EXTENDED": {
      const extendedUntil = activity.meta.validUntil;
      return {
        title: extendedUntil
          ? activityCopy.extended(formatTime(extendedUntil))
          : activityCopy.extendedNoTime,
        detail: activityCopy.extendedDetail,
        tone: "check",
      };
    }
    case "EDITED":
      return {
        title: activityCopy.edited,
        detail: actorLine(activity, context),
        tone: "neutral",
      };
    case "PAUSED":
      return {
        title: activityCopy.paused,
        detail: actorLine(activity, context),
        tone: "check",
      };
    case "RESUMED":
      return {
        title: activityCopy.resumed,
        detail: actorLine(activity, context),
        tone: "neutral",
      };
    case "REVOKED":
      return {
        title:
          isByViewer(activity, context) || !activity.actorName
            ? activityCopy.revokedByYou
            : activityCopy.revokedBy(firstNameOf(activity.actorName)),
        detail: activityCopy.revokedDetail,
        tone: "deny",
      };
    case "REVOKE_UNDONE":
      return {
        title: activityCopy.revokeUndone,
        detail: activityCopy.revokeUndoneDetail,
        tone: "neutral",
      };
    case "DENIED":
      return { title: activityCopy.denied(gateName), tone: "deny" };
    case "ALLOW_EARLY_ASKED":
      return {
        title: activityCopy.allowEarlyAsked(guardFirstName(activity)),
        tone: "check",
      };
    case "EXTEND_ASKED":
      return {
        title: activityCopy.extendAsked(guardFirstName(activity)),
        tone: "check",
      };
  }
}

function activityTimeLabel(at: string, now: Date): string {
  return lagosDayKey(at) === lagosDayKey(now)
    ? formatTime(at)
    : formatRelativeDayAndTime(at, now);
}

/** The activity of a pass, newest first, in the words of 22. */
export function activityRows(
  pass: PassDetail,
  context: Omit<ActivityContext, "guestFirstName">,
  now: Date,
): ActivityRow[] {
  const activityContext: ActivityContext = {
    ...context,
    guestFirstName: passGuestFirstName(pass),
  };
  return [...pass.activity]
    .sort(
      (firstActivity, secondActivity) =>
        Date.parse(secondActivity.at) - Date.parse(firstActivity.at),
    )
    .map((activity, activityPosition) => ({
      key: activity.id ?? `${activity.type}-${activity.at}-${activityPosition}`,
      ...describeActivity(activity, activityContext),
      timeLabel: activityTimeLabel(activity.at, now),
    }));
}

/**
 * The gate photo of the latest check-in that has one (`meta.photoFileId`,
 * read through `GET /tenant/files/{id}`).
 */
export function gatePhotoOf(pass: PassDetail): GatePhoto | null {
  const checkIns = pass.activity
    .filter((activity) => activity.type === "CHECKED_IN")
    .sort(
      (firstActivity, secondActivity) =>
        Date.parse(secondActivity.at) - Date.parse(firstActivity.at),
    );
  for (const checkIn of checkIns) {
    const fileId = checkIn.meta.photoFileId;
    if (fileId) {
      return {
        fileId,
        gateName: checkIn.meta.gateName ?? "",
        guardName: guardFirstName(checkIn),
      };
    }
  }
  return null;
}
