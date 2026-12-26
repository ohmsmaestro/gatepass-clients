import * as Device from "expo-device";
import { Platform } from "react-native";
import { environment } from "../../app/env";
import { guardApi, setDeviceToken } from "../../data/api/guardApi";
import { openGateDatabaseWithKey } from "../../data/db/gateDatabaseHandle";
import { metaRepository } from "../../data/repositories/metaRepository";
import { useDeviceStore } from "../../state/deviceStore";
import { adoptServerTime } from "../clock/trustedClock";
import { deviceKeyStore } from "../crypto/deviceKeys";
import { loadDeviceCrypto } from "../crypto/ed25519";
import { bytesToBase64Url, bytesToHex } from "../crypto/encoding";
import { startGateEngine } from "../engine/gateEngine";
import { eraseEnrolment, wipeRevokedDevice } from "./wipeDevice";

const SYMMETRIC_KEY_BYTE_COUNT = 32;
const UNKNOWN_MODEL = "Unknown";
/** Android 10: the oldest system a gate phone may run (ARCHITECTURE section 15). */
const MINIMUM_ANDROID_API_LEVEL = 29;
/**
 * A gate phone needs 3 GB of memory (GRD-NFR-007; ARCHITECTURE section 15
 * blocks the 1–2 GB Android Go phones). The system reports what the kernel
 * can use, which on a phone sold as 3 GB is about 2.7–2.9 GB and on one
 * sold as 2 GB under 2 GB, so the line is drawn between them.
 */
const MINIMUM_TOTAL_MEMORY_BYTES = 2.5 * 1024 * 1024 * 1024;

interface PhoneDescription {
  model: string;
  osVersion: string;
}

function describePhone(): PhoneDescription {
  if (Platform.OS === "android") {
    const { Manufacturer, Model, Release } = Platform.constants;
    return {
      model: `${Manufacturer} ${Model}`.trim() || UNKNOWN_MODEL,
      osVersion: `Android ${Release}`,
    };
  }
  return {
    model: UNKNOWN_MODEL,
    osVersion: `${Platform.OS} ${Platform.Version}`,
  };
}

/**
 * Whether this phone may be a gate phone (GRD-128): Android 10 or later
 * and at least 3 GB of memory. A phone that does not report its memory is
 * let through: the check must never refuse a phone it knows nothing about.
 */
export function isPhoneSupported(): boolean {
  if (Platform.OS !== "android") {
    return true;
  }
  if (Number(Platform.Version) < MINIMUM_ANDROID_API_LEVEL) {
    return false;
  }
  const totalMemoryBytes = Device.totalMemory;
  return (
    totalMemoryBytes === null || totalMemoryBytes >= MINIMUM_TOTAL_MEMORY_BYTES
  );
}

/**
 * Binds this phone to the gate of an enrolment code (SYSTEM_DESIGN section
 * 3): a new Ed25519 device key pair, then `POST /guard/devices/enrol`, then
 * the secrets and the encrypted database.
 *
 * On a phone that is already linked, the old enrolment is erased only after
 * the platform has accepted the new code. Throws `AppError` when the
 * platform refuses the code or cannot be reached.
 */
export async function enrolDevice(enrolmentCode: string): Promise<void> {
  const deviceCrypto = await loadDeviceCrypto();
  const deviceKeyPair = deviceCrypto.generateKeyPair();
  const phone = describePhone();

  const enrolment = await guardApi.enrolDevice({
    code: enrolmentCode,
    publicKey: bytesToBase64Url(deviceKeyPair.publicKey),
    model: phone.model,
    osVersion: phone.osVersion,
    appVersion: environment.appVersion,
  });

  await eraseEnrolment();

  const databaseKey = bytesToHex(
    deviceCrypto.randomBytes(SYMMETRIC_KEY_BYTE_COUNT),
  );
  await deviceKeyStore.writeEnrolment(
    {
      deviceToken: enrolment.deviceToken,
      devicePublicKey: bytesToBase64Url(deviceKeyPair.publicKey),
      devicePrivateKey: bytesToBase64Url(deviceKeyPair.privateKey),
      databaseKey,
      fileKey: bytesToHex(deviceCrypto.randomBytes(SYMMETRIC_KEY_BYTE_COUNT)),
    },
    {
      bridgeNumber: enrolment.bridge.number,
      bridgeDeviceCode: enrolment.bridge.deviceCode,
      sosSmsNumber: enrolment.sos.smsNumber,
      sosSmsSecret: enrolment.sos.smsSecret,
    },
  );
  setDeviceToken(enrolment.deviceToken);

  const estate = {
    id: enrolment.estate.id,
    code: enrolment.estate.code,
    name: enrolment.estate.name,
    area: enrolment.estate.area,
    officePhone: enrolment.estate.officePhone,
    officeHoursLabel: enrolment.estate.officeHoursLabel ?? null,
    timezone: enrolment.estate.timezone,
  };
  const gate = {
    id: enrolment.gate.id,
    name: enrolment.gate.name,
    descriptor: enrolment.gate.descriptor ?? null,
    tag: enrolment.gate.tag,
  };

  const gateDatabase = await openGateDatabaseWithKey(databaseKey);
  const clockOffsetMilliseconds = adoptServerTime(enrolment.serverTime);
  await gateDatabase.transaction(async (transaction) => {
    await metaRepository.set(transaction, "device_id", enrolment.deviceId);
    await metaRepository.set(transaction, "estate", estate);
    await metaRepository.set(transaction, "gate", gate);
    await metaRepository.set(
      transaction,
      "clock_offset_ms",
      clockOffsetMilliseconds,
    );
  });

  useDeviceStore.getState().update({
    status: "settingUp",
    deviceId: enrolment.deviceId,
    estate,
    gate,
    lastSyncAt: null,
    connectivity: "online",
    wasRevoked: false,
  });
  // The first full pull of the gate cache; 67's first-sync step waits for it.
  startGateEngine(() => {
    void wipeRevokedDevice();
  });
}

/** The first PIN step is over (or skipped): guards can sign in. */
export function finishSetup(): void {
  useDeviceStore.getState().update({ status: "enrolled" });
}
