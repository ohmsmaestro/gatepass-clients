import type { GatepassApiClient, Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import Constants from "expo-constants";
import { useEffect } from "react";
import { Platform } from "react-native";
import { create } from "zustand";
import { queryKeys, staleTimes } from "../data/keys";

/**
 * The running build's version and what the platform says about it
 * (platform SYSTEM_DESIGN section 3, gap P-16): every request carries
 * `X-App-Version` and `X-App-Platform`; `GET /public/app-config` names the
 * minimum supported version, and a build below it gets
 * `426 APP_UPDATE_REQUIRED` on every call. Either answer blocks the app
 * behind the "Update Gatepass" screen.
 */
export type AppConfig = Schema<"PublicAppConfig">;

const UNKNOWN_VERSION = "0.0.0";

/** "1.0.0", from the binary. */
export const RUNNING_APP_VERSION =
  Constants.expoConfig?.version ?? UNKNOWN_VERSION;

export const APP_PLATFORM = Platform.OS === "ios" ? "IOS" : "ANDROID";

/** The headers that tell the platform which build is calling. */
export function appVersionHeaders(): Record<string, string> {
  return {
    "X-App-Version": RUNNING_APP_VERSION,
    "X-App-Platform": APP_PLATFORM,
  };
}

/** The error code of a call refused because the build is too old. */
export const APP_UPDATE_REQUIRED_CODE = "APP_UPDATE_REQUIRED";

function versionNumbers(version: string): number[] {
  return version
    .split(".")
    .map((versionPart) => Number.parseInt(versionPart, 10))
    .map((versionNumber) => (Number.isNaN(versionNumber) ? 0 : versionNumber));
}

/** Whether `version` is older than `minimumVersion` ("1.2.0" < "1.10.0"). */
export function isVersionBelow(
  version: string,
  minimumVersion: string,
): boolean {
  const runningNumbers = versionNumbers(version);
  const minimumNumbers = versionNumbers(minimumVersion);
  const partCount = Math.max(runningNumbers.length, minimumNumbers.length);
  for (let position = 0; position < partCount; position += 1) {
    const runningNumber = runningNumbers[position] ?? 0;
    const minimumNumber = minimumNumbers[position] ?? 0;
    if (runningNumber !== minimumNumber) {
      return runningNumber < minimumNumber;
    }
  }
  return false;
}

/** How often the minimum is re-read while the update screen is up. */
const BLOCKED_RECHECK_MILLISECONDS = 30_000;

interface AppVersionState {
  /** True once the platform said this build is no longer supported. */
  isUpdateRequired: boolean;
  /** The store page to open, when the platform named one. */
  updateUrl: string | null;
  /** Remote feature flags of the last `app-config` answer. */
  flags: Readonly<Record<string, boolean>>;
  noteAppConfig: (appConfig: AppConfig) => void;
  /**
   * A call was answered `426 APP_UPDATE_REQUIRED`; the store page is the
   * `updateUrl` of the answer's first detail, when it carries one.
   */
  noteUpdateRequired: (updateUrl?: string) => void;
}

export const useAppVersionStore = create<AppVersionState>()((setState) => ({
  isUpdateRequired: false,
  updateUrl: null,
  flags: {},
  noteAppConfig(appConfig) {
    setState((currentState) => ({
      // The platform's own word on the minimum: it also lifts the block
      // once the minimum is lowered to a version this build meets.
      isUpdateRequired: isVersionBelow(
        RUNNING_APP_VERSION,
        appConfig.minVersion,
      ),
      updateUrl: appConfig.updateUrl || currentState.updateUrl,
      flags: appConfig.flags ?? {},
    }));
  },
  noteUpdateRequired(updateUrl) {
    setState((currentState) => ({
      isUpdateRequired: true,
      updateUrl: updateUrl || currentState.updateUrl,
    }));
  },
}));

/** Minimum supported version and flags: `GET /public/app-config`. No sign-in needed. */
export async function fetchAppConfig(
  apiClient: GatepassApiClient,
): Promise<AppConfig> {
  const { data: appConfig } = await apiClient.GET("/public/app-config", {
    params: {
      query: {
        app: "TENANT",
        platform: APP_PLATFORM,
        version: RUNNING_APP_VERSION,
      },
    },
  });
  if (!appConfig) {
    throw new Error("The app configuration answer was empty.");
  }
  return appConfig;
}

/**
 * Asks the platform for the minimum supported version at start-up and
 * every hour the app stays open, signed in or not (every half minute
 * while the update screen is up). A failed read changes
 * nothing: the app is only ever blocked on the platform's word.
 */
export function useAppConfigCheck(): void {
  const apiClient = useApiClient();
  const isUpdateRequired = useAppVersionStore(
    (appVersion) => appVersion.isUpdateRequired,
  );
  const appConfigQuery = useQuery({
    queryKey: queryKeys.appConfig(),
    staleTime: staleTimes.appConfig,
    // Behind the update screen the minimum is asked for again every half
    // minute, so the block lifts soon after the platform lowers it.
    refetchInterval: isUpdateRequired
      ? BLOCKED_RECHECK_MILLISECONDS
      : staleTimes.appConfig,
    retry: false,
    queryFn: () => fetchAppConfig(apiClient),
  });
  const appConfig = appConfigQuery.data;
  useEffect(() => {
    if (appConfig !== undefined) {
      useAppVersionStore.getState().noteAppConfig(appConfig);
    }
  }, [appConfig]);
}
