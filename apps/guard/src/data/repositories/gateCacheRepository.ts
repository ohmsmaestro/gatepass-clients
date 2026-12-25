import { appGateReader } from "../db/appGateReader";
import { createGateCache } from "./gateCache";

/** The gate cache of the open database. Reads are empty while none is open. */
export const gateCache = createGateCache(appGateReader);
