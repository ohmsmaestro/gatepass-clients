import {
  previewAnnouncementAudiences,
  previewAnnouncementList,
  previewCancelAnnouncement,
  previewCreateAnnouncement,
  previewUnpinAnnouncement,
} from "./announcements-preview";
import clientRequest from "./client";
import { handleRequest } from "./client/request";
import {
  IS_DESIGN_PREVIEW,
  designPreviewError,
  designPreviewResponse,
} from "./design-preview";
import type { PreviewResult } from "./people-preview";
import type {
  Announcement,
  AnnouncementAudiences,
  AnnouncementCreate,
  AnnouncementCreateResponse,
  AnnouncementListQuery,
  AnnouncementListResponse,
  AnnouncementUnpin,
} from "@/api/interfaces/announcements";

/** Rows a page of the Sent list holds; the platform's default. */
export const ANNOUNCEMENTS_PAGE_SIZE = 25;

function designPreviewResult<ResponseData>(
  previewResult: PreviewResult<ResponseData>,
) {
  return "error" in previewResult
    ? designPreviewError<ResponseData>(previewResult.error)
    : designPreviewResponse(previewResult.data);
}

/**
 * Who an announcement can go to, with live counts: the role audiences,
 * the streets and the price of one text message. Open to every console
 * role; the counts hold only what the caller's role may see.
 */
function getAnnouncementAudiencesApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewAnnouncementAudiences());
  }
  return handleRequest<AnnouncementAudiences>(() =>
    clientRequest().get("estate/announcements/audiences"),
  );
}

/** Sent and scheduled announcements, newest first, by audience. */
function getAnnouncementsApi(announcementListQuery: AnnouncementListQuery) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(
      previewAnnouncementList(announcementListQuery),
    );
  }
  return handleRequest<AnnouncementListResponse>(() =>
    clientRequest().get("estate/announcements", {
      params: {
        audience: announcementListQuery.audience || undefined,
        page: announcementListQuery.page,
        size: ANNOUNCEMENTS_PAGE_SIZE,
      },
    }),
  );
}

/**
 * Sends an announcement now, or later when `scheduledFor` is given.
 * `ANNOUNCEMENT_NO_AUDIENCE` when nobody is chosen. The answer carries
 * the per-audience counts that 197 · Announcements — sent draws.
 */
function createAnnouncementApi({
  idempotencyKey,
  ...createRequest
}: AnnouncementCreate) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewCreateAnnouncement(createRequest));
  }
  return handleRequest<AnnouncementCreateResponse>(() =>
    clientRequest({}, { idempotencyKey }).post(
      "estate/announcements",
      createRequest,
    ),
  );
}

/**
 * Cancels a scheduled announcement before it goes out.
 * `ANNOUNCEMENT_ALREADY_SENT` once it has been sent.
 */
function cancelAnnouncementApi(announcementId: string) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(previewCancelAnnouncement(announcementId));
  }
  return handleRequest<null>(() =>
    clientRequest().delete(
      `estate/announcements/${encodeURIComponent(announcementId)}`,
    ),
  );
}

/** Takes a sent announcement off the top of the apps; it stays in "Sent". */
function unpinAnnouncementApi({ announcementId, version }: AnnouncementUnpin) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResult(
      previewUnpinAnnouncement({ announcementId, version }),
    );
  }
  return handleRequest<Announcement>(() =>
    clientRequest({ headers: { "If-Match": String(version) } }).patch(
      `estate/announcements/${encodeURIComponent(announcementId)}`,
      { pinUntil: null },
    ),
  );
}

export {
  getAnnouncementAudiencesApi,
  getAnnouncementsApi,
  createAnnouncementApi,
  cancelAnnouncementApi,
  unpinAnnouncementApi,
};
