import type { Schema } from "@gatepass/api-client";

/**
 * `GET /estate/announcements/audiences`: the "Send to" chips of
 * 196 · Announcements. The counts hold only people with an active
 * account, and only the audiences the caller's role may see.
 */
export type AnnouncementAudiences = Schema<"EstateAnnouncementAudiences">;
export type AudienceStreet = AnnouncementAudiences["streets"][number];
export type AudienceRole = Schema<"EstateAudienceRole">;
export type AnnouncementCategory = Schema<"EstateAnnouncementCategory">;

/** `GET /estate/announcements`: the "Sent" card, newest first. */
export type Announcement = Schema<"EstateAnnouncement">;
export type AnnouncementListResponse = Schema<"EstateAnnouncementListResponse">;

/** Query of the Sent list; an empty audience means "All audiences". */
export interface AnnouncementListQuery {
  audience: AudienceRole | "";
  page: number;
}

/** `POST /estate/announcements`: send now, or later with `scheduledFor`. */
export type AnnouncementCreateRequest =
  Schema<"EstateAnnouncementCreateRequest">;
export type AnnouncementCreateResponse =
  Schema<"EstateAnnouncementCreateResponse">;
export type AnnouncementRecipientCounts =
  AnnouncementCreateResponse["recipientCounts"];

export interface AnnouncementCreate extends AnnouncementCreateRequest {
  /** Sent as `Idempotency-Key`; not part of the request body. */
  idempotencyKey: string;
}

/** `PATCH /estate/announcements/{id}` with `pinUntil: null`: unpin. */
export interface AnnouncementUnpin {
  announcementId: string;
  /** Sent as `If-Match`. */
  version: number;
}
