import { AppError, type Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import { useEffect } from "react";
import { Platform } from "react-native";
import { create } from "zustand";
import { queryKeys } from "../api/keys";

/**
 * The running build's version and what the platform says about it
 * (platform SYSTEM_DESIGN section 3): every request carries
 * `X-App-Version` and `X-App-Platform`; `GET /public/app-config` names the
 * minimum supported version, and a build below it gets
 * `426 APP_UPDATE_REQUIRED` on every call. Either answer blocks the app
 * behind the "Update Gatepass" screen.
 */
type AppConfig = Schema<"PublicAppConfig">;

const UNKNOWN_VERSION = "0.0.0";
const RUNNING_APP_VERSION = Constants.expoConfig?.version ?? UNKNOWN_VERSION;
const APP_PLATFORM = Platform.OS === "ios" ? "IOS" : "ANDROID";
/** The minimum version is asked for again this often while the app is open. */
const APP_CONFIG_STALE_MILLISECONDS = 60 * 60 * 1000;

/** The error code of a call refused because the build is too old. */
const APP_UPDATE_REQUIRED_CODE = "APP_UPDATE_REQUIRED";
const HTTP_UPGRADE_REQUIRED = 426;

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
  noteAppConfig: (appConfig: AppConfig) => void;
  /** A call was answered `426 APP_UPDATE_REQUIRED`. */
  noteUpdateRequired: (storeUrl: string | undefined) => void;
}

export const useAppVersionStore = create<AppVersionState>()((setState) => ({
  isUpdateRequired: false,
  updateUrl: null,
  noteAppConfig(appConfig) {
    setState((currentState) => ({
      // The platform's own word on the minimum: it also lifts the block
      // once the minimum is lowered to a version this build meets.
      isUpdateRequired: isVersionBelow(
        RUNNING_APP_VERSION,
        appConfig.minVersion,
      ),
      updateUrl: appConfig.updateUrl || currentState.updateUrl,
    }));
  },
  noteUpdateRequired(storeUrl) {
    setState((currentState) => ({
      isUpdateRequired: true,
      updateUrl: storeUrl || currentState.updateUrl,
    }));
  },
}));

/** Whether a failed call was refused because the build is too old. */
export function isUpdateRequiredError(
  thrownValue: unknown,
): thrownValue is AppError {
  return (
    thrownValue instanceof AppError &&
    (thrownValue.code === APP_UPDATE_REQUIRED_CODE ||
      thrownValue.status === HTTP_UPGRADE_REQUIRED)
  );
}

/**
 * The store page a `426 APP_UPDATE_REQUIRED` answer names
 * (`error.details[0].updateUrl`, the response `AppUpdateRequired` of the
 * contract); `undefined` when it names none.
 */
export function updateUrlOf(updateRequiredError: AppError): string | undefined {
  return updateRequiredError.textDetail("updateUrl");
}

/**
 * Keeps the forced update current (platform SYSTEM_DESIGN section 3).
 * Mounted once.
 *
 * - `GET /public/app-config` is read at start-up and every hour the app
 *   stays open, signed in or not. A failed read changes nothing: the app
 *   is only ever blocked on the platform's word.
 * - Every failed read or write is looked at: `426 APP_UPDATE_REQUIRED`
 *   raises the update screen, with the store page of
 *   `details[0].updateUrl` when the answer names one.
 */
export function useForcedUpdateWatch(): void {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();

  const isUpdateRequired = useAppVersionStore(
    (appVersion) => appVersion.isUpdateRequired,
  );
  const appConfigQuery = useQuery({
    queryKey: queryKeys.appConfig(),
    staleTime: APP_CONFIG_STALE_MILLISECONDS,
    // Behind the update screen the minimum is asked for again every half
    // minute, so the block lifts soon after the platform lowers it.
    refetchInterval: isUpdateRequired
      ? BLOCKED_RECHECK_MILLISECONDS
      : APP_CONFIG_STALE_MILLISECONDS,
    retry: false,
    queryFn: async () => {
      const { data: appConfig } = await apiClient.GET("/public/app-config", {
        params: {
          query: {
            app: "LANDLORD",
            platform: APP_PLATFORM,
            version: RUNNING_APP_VERSION,
          },
        },
      });
      if (!appConfig) {
        throw new Error("The app configuration answer was empty.");
      }
      return appConfig;
    },
  });
  const appConfig = appConfigQuery.data;
  useEffect(() => {
    if (appConfig !== undefined) {
      useAppVersionStore.getState().noteAppConfig(appConfig);
    }
  }, [appConfig]);

  useEffect(() => {
    function noteError(thrownValue: unknown) {
      if (isUpdateRequiredError(thrownValue)) {
        useAppVersionStore
          .getState()
          .noteUpdateRequired(updateUrlOf(thrownValue));
      }
    }
    const stopWatchingQueries = queryClient
      .getQueryCache()
      .subscribe((cacheEvent) => {
        if (
          cacheEvent.type === "updated" &&
          cacheEvent.action.type === "error"
        ) {
          noteError(cacheEvent.action.error);
        }
      });
    const stopWatchingMutations = queryClient
      .getMutationCache()
      .subscribe((cacheEvent) => {
        if (
          cacheEvent.type === "updated" &&
          cacheEvent.action.type === "error"
        ) {
          noteError(cacheEvent.action.error);
        }
      });
    return () => {
      stopWatchingQueries();
      stopWatchingMutations();
    };
  }, [queryClient]);
}
