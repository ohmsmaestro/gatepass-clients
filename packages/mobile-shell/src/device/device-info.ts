import type { Schema } from "@gatepass/api-client";
import Constants from "expo-constants";
import * as Crypto from "expo-crypto";
import { Platform } from "react-native";
import { secureStorage } from "../storage/secure-storage";

export type DeviceInfo = Schema<"AuthDeviceInfo">;

const UNKNOWN_MODEL = "Unknown";
const UNKNOWN_APP_VERSION = "0.0.0";

let installIdInProgress: Promise<string> | null = null;

/**
 * The stable identifier of this install. Created once, kept in the secure
 * store and not erased by sign-out, so the platform recognises the phone on
 * the next sign-in.
 */
export function readInstallId(): Promise<string> {
  installIdInProgress ??= (async () => {
    const storedInstallId = await secureStorage.read("deviceId");
    if (storedInstallId !== null) {
      return storedInstallId;
    }
    const newInstallId = Crypto.randomUUID();
    await secureStorage.write("deviceId", newInstallId);
    return newInstallId;
  })();
  return installIdInProgress;
}

/** The `device` object sent with sign-in and sign-up. */
export async function readDeviceInfo(): Promise<DeviceInfo> {
  return {
    installId: await readInstallId(),
    platform: Platform.OS === "ios" ? "IOS" : "ANDROID",
    model: Constants.deviceName ?? UNKNOWN_MODEL,
    appVersion: Constants.expoConfig?.version ?? UNKNOWN_APP_VERSION,
  };
}

/**
 * The headers that tell the platform which build and which install is
 * calling: `X-App-Version`, `X-App-Platform` and `X-Install-Id`. Pass the
 * function to `ApiProvider` as (part of) `getAdditionalHeaders`.
 */
export async function readClientHeaders(): Promise<Record<string, string>> {
  return {
    "X-App-Version": Constants.expoConfig?.version ?? UNKNOWN_APP_VERSION,
    "X-App-Platform": Platform.OS === "ios" ? "IOS" : "ANDROID",
    "X-Install-Id": await readInstallId(),
  };
}
