import { dateFromLagosDayAndMinutes, todayDayKey } from "@gatepass/core";
import * as yup from "yup";

export const ANNOUNCEMENT_TITLE_MAX_LENGTH = 80;
export const ANNOUNCEMENT_MESSAGE_MAX_LENGTH = 1000;

/** `HH:MM` of a time field as minutes since midnight; `null` when unreadable. */
export function minutesOfClockTime(clockTime: string): number | null {
  const match = /^(\d{2}):(\d{2})$/.exec(clockTime);
  if (match === null) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}

/** 196 · Announcements: the composer (rules from the estate PRD 6.12). */
export const announcementSchema = yup.object({
  title: yup
    .string()
    .trim()
    .required("Enter a title")
    .min(3, "The title needs at least 3 characters")
    .max(
      ANNOUNCEMENT_TITLE_MAX_LENGTH,
      `Keep the title to ${ANNOUNCEMENT_TITLE_MAX_LENGTH} characters`,
    ),
  body: yup
    .string()
    .trim()
    .required("Enter a message")
    .min(10, "The message needs at least 10 characters")
    .max(
      ANNOUNCEMENT_MESSAGE_MAX_LENGTH,
      "Keep the message to 1,000 characters",
    ),
  audienceRoles: yup.array().of(yup.string().required()).required(),
  streetId: yup.string(),
  unitId: yup.string(),
  /** "street" and "house" need a choice; the roles need at least one. */
  audienceKind: yup
    .string()
    .oneOf(["roles", "street", "house"])
    .required()
    .test("audience-chosen", function validateAudience(audienceKind) {
      const { audienceRoles, streetId, unitId } = this.parent as {
        audienceRoles: string[];
        streetId: string;
        unitId: string;
      };
      if (audienceKind === "street" && !streetId) {
        return this.createError({ message: "Choose a street." });
      }
      if (audienceKind === "house" && !unitId) {
        return this.createError({ message: "Choose a house." });
      }
      if (audienceKind === "roles" && audienceRoles.length === 0) {
        return this.createError({ message: "Choose who to send to." });
      }
      return true;
    }),
  isPinned: yup.boolean().required(),
  pinUntil: yup.string().when("isPinned", {
    is: true,
    then: (pinDate) =>
      pinDate
        .required("Choose the last day it stays pinned")
        .test(
          "today-or-later",
          "Choose today or a later day",
          (pinUntil) => (pinUntil ?? "") >= todayDayKey(),
        ),
  }),
  alsoSms: yup.boolean().required(),
});

/** "Schedule" on 196 · Announcements: "Send on *" and "At *". */
export const announcementScheduleSchema = yup.object({
  sendOn: yup
    .string()
    .required("Choose a day")
    .test(
      "today-or-later",
      "Choose today or a later day",
      (sendOn) => (sendOn ?? "") >= todayDayKey(),
    ),
  sendAt: yup
    .string()
    .required("Choose a time")
    .test(
      "in-the-future",
      "Choose a time that hasn’t passed",
      function (sendAt) {
        const { sendOn } = this.parent as { sendOn: string };
        const minutesOfDay = minutesOfClockTime(sendAt ?? "");
        if (minutesOfDay === null) {
          return false;
        }
        const sendTime = dateFromLagosDayAndMinutes(sendOn, minutesOfDay);
        // An unreadable day is reported by the day field.
        return sendTime === null || sendTime.getTime() > Date.now();
      },
    ),
});
