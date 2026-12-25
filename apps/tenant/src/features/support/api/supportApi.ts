import type { GatepassApiClient, Schema } from "@gatepass/api-client";
import { tenancyHeader } from "../../../data/tenancyHeader";

/**
 * The help and support-chat requests as plain functions over the typed
 * client; the hooks wrap them with the query cache. Each acts in the
 * active home (`X-Tenancy-Id`) and throws `AppError` when the platform
 * refuses.
 */
export type Help = Schema<"TenantHelp">;
export type SupportConversation = Schema<"TenantSupportConversation">;
export type SupportMessage = Schema<"TenantSupportMessage">;

/** Questions and contact details of 64: `GET /tenant/help`. */
export async function fetchHelp(apiClient: GatepassApiClient): Promise<Help> {
  const { data: help } = await apiClient.GET("/tenant/help", {
    params: { header: tenancyHeader() },
  });
  if (!help) {
    throw new Error("The help answer was empty.");
  }
  return help;
}

/** The user's support thread: `GET /tenant/support/conversation`. */
export async function fetchSupportConversation(
  apiClient: GatepassApiClient,
): Promise<SupportConversation> {
  const { data: conversation } = await apiClient.GET(
    "/tenant/support/conversation",
    { params: { header: tenancyHeader() } },
  );
  if (!conversation) {
    throw new Error("The support conversation answer was empty.");
  }
  return conversation;
}

/**
 * Sends one message: `POST /tenant/support/messages` with the
 * `Idempotency-Key` of that message, so a retry never posts it twice.
 */
export async function sendSupportMessage(
  apiClient: GatepassApiClient,
  body: string,
  attachmentFileIds: string[],
  idempotencyKey: string,
): Promise<SupportMessage> {
  const { data: message } = await apiClient.POST("/tenant/support/messages", {
    params: {
      header: { ...tenancyHeader(), "Idempotency-Key": idempotencyKey },
    },
    body: { body, attachmentFileIds },
  });
  if (!message) {
    throw new Error("The support message answer was empty.");
  }
  return message;
}

/** A short-lived read URL of an attached photo: `GET /tenant/files/{id}`. */
export async function fetchAttachmentUrl(
  apiClient: GatepassApiClient,
  fileId: string,
): Promise<string> {
  const { data: download } = await apiClient.GET("/tenant/files/{id}", {
    params: { header: tenancyHeader(), path: { id: fileId } },
  });
  if (!download) {
    throw new Error("The file answer was empty.");
  }
  return download.url;
}
