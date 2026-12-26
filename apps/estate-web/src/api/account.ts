import clientRequest from "./client";
import { type RequestResult, handleRequest } from "./client/request";
import {
  IS_DESIGN_PREVIEW,
  designPreviewError,
  designPreviewResponse,
} from "./design-preview";
import type {
  FileUploadSlot,
  PasswordChangeRequest,
  PasswordChangeResponse,
  ProfilePhotoUpload,
  ProfilePhotoUploadResult,
  SignOutOthersResponse,
  SignedInDevice,
  UpdateAccountRequest,
} from "@/api/interfaces/account";
import type { CurrentUser } from "@/api/interfaces/auth";
import { DESIGN_PREVIEW_SESSION } from "./auth";

/** `/auth/**` calls are not estate-scoped: no `X-Estate-Id`. */
const NOT_ESTATE_SCOPED = { isEstateScoped: false };

/* Design preview: the sessions drawn on 203 · Settings — My account. */

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

function daysAgo(days: number): string {
  return new Date(Date.now() - days * MILLISECONDS_PER_DAY).toISOString();
}

let previewUser: CurrentUser = DESIGN_PREVIEW_SESSION.user;

let previewDevices: SignedInDevice[] = [
  {
    id: "00000000-0000-4000-8000-00000000de01",
    label: "Chrome on Windows",
    coarseLocation: "Lekki, Lagos",
    lastActiveAt: daysAgo(0),
    current: true,
  },
  {
    id: "00000000-0000-4000-8000-00000000de02",
    label: "Safari on MacBook Air",
    coarseLocation: "Victoria Island",
    lastActiveAt: daysAgo(2),
    current: false,
  },
  {
    id: "00000000-0000-4000-8000-00000000de03",
    label: "Chrome on Android",
    coarseLocation: "Lekki",
    lastActiveAt: daysAgo(5),
    current: false,
  },
];

/** Design preview: this current password is "wrong". */
const PREVIEW_WRONG_PASSWORD = "wrong-password";
/** Design preview: this new password was "used before". */
const PREVIEW_REUSED_PASSWORD = "Reused-Password-1";

/* Endpoint functions */

/** Answers the updated user; the caller refreshes the session to show it. */
function updateAccountApi(accountRequest: UpdateAccountRequest) {
  if (IS_DESIGN_PREVIEW) {
    // The preview has no file store, so a new photo is not shown.
    // An explicit `null` takes the email off the account.
    const { email, ...profileFields } = accountRequest;
    delete profileFields.photoFileId;
    previewUser = { ...previewUser, ...profileFields };
    if (email === null) {
      delete previewUser.email;
    } else if (email !== undefined) {
      previewUser.email = email;
    }
    DESIGN_PREVIEW_SESSION.user = previewUser;
    return designPreviewResponse(previewUser);
  }
  return handleRequest<CurrentUser>(() =>
    clientRequest({}, NOT_ESTATE_SCOPED).patch("auth/me", accountRequest),
  );
}

/**
 * Uploads a profile photo: asks the platform for a pre-signed slot, then
 * sends the file to it. The `fileId` goes to `PATCH /auth/me`.
 */
async function uploadProfilePhotoApi({
  photoFile,
}: ProfilePhotoUpload): Promise<RequestResult<ProfilePhotoUploadResult>> {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse<ProfilePhotoUploadResult>({
      fileId: "00000000-0000-4000-8000-0000000f11e1",
    });
  }
  const [uploadSlot, slotError] = await handleRequest<FileUploadSlot>(() =>
    clientRequest().post("estate/files", {
      purpose: "PROFILE_PHOTO",
      contentType: photoFile.type,
      sizeBytes: photoFile.size,
    }),
  );
  if (slotError) {
    return [null, slotError];
  }
  // The slot is on the file store, not the API: no cookies, no CSRF header.
  return handleRequest<ProfilePhotoUploadResult>(async () => {
    const uploadResponse = await clientRequest(
      { baseURL: undefined, withCredentials: false, withXSRFToken: false },
      NOT_ESTATE_SCOPED,
    ).put(uploadSlot.uploadUrl, photoFile, {
      headers: { "Content-Type": photoFile.type, ...uploadSlot.headers },
    });
    return { ...uploadResponse, data: { fileId: uploadSlot.fileId } };
  });
}

function getSignedInDevicesApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewDevices);
  }
  return handleRequest<SignedInDevice[]>(() =>
    clientRequest({}, NOT_ESTATE_SCOPED).get("auth/devices"),
  );
}

function signOutDeviceApi(deviceId: string) {
  if (IS_DESIGN_PREVIEW) {
    previewDevices = previewDevices.filter(
      (signedInDevice) => signedInDevice.id !== deviceId,
    );
    return designPreviewResponse<void>(undefined);
  }
  return handleRequest<void>(() =>
    clientRequest({}, NOT_ESTATE_SCOPED).delete(
      `auth/devices/${encodeURIComponent(deviceId)}`,
    ),
  );
}

function signOutOtherDevicesApi() {
  if (IS_DESIGN_PREVIEW) {
    const otherDeviceCount = previewDevices.filter(
      (signedInDevice) => !signedInDevice.current,
    ).length;
    previewDevices = previewDevices.filter(
      (signedInDevice) => signedInDevice.current,
    );
    return designPreviewResponse<SignOutOthersResponse>({
      signedOut: otherDeviceCount,
    });
  }
  return handleRequest<SignOutOthersResponse>(() =>
    clientRequest({}, NOT_ESTATE_SCOPED).post("auth/devices/sign-out-others"),
  );
}

/** The console always signs the other sessions out. */
function changePasswordApi(passwordRequest: PasswordChangeRequest) {
  if (IS_DESIGN_PREVIEW) {
    if (passwordRequest.currentPassword === PREVIEW_WRONG_PASSWORD) {
      return designPreviewError<PasswordChangeResponse>({
        status: 401,
        code: "AUTH_INVALID_CREDENTIALS",
        message: "The current password is not correct.",
      });
    }
    if (passwordRequest.newPassword === PREVIEW_REUSED_PASSWORD) {
      return designPreviewError<PasswordChangeResponse>({
        status: 422,
        code: "PASSWORD_REUSED",
        message: "You have used this password before.",
      });
    }
    previewUser = {
      ...previewUser,
      passwordChangedAt: new Date().toISOString(),
    };
    DESIGN_PREVIEW_SESSION.user = previewUser;
    previewDevices = previewDevices.filter(
      (signedInDevice) => signedInDevice.current,
    );
    return designPreviewResponse<PasswordChangeResponse>({});
  }
  return handleRequest<PasswordChangeResponse>(() =>
    clientRequest({}, NOT_ESTATE_SCOPED).post(
      "auth/password/change",
      passwordRequest,
    ),
  );
}

export {
  updateAccountApi,
  uploadProfilePhotoApi,
  getSignedInDevicesApi,
  signOutDeviceApi,
  signOutOtherDevicesApi,
  changePasswordApi,
};
