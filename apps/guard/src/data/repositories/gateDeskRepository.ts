import { appGateReader } from "../db/appGateReader";
import { createGateDesk } from "./gateDesk";

/** The walk-in, capture, timer and emergency tables of the open database. */
export const gateDesk = createGateDesk(appGateReader);
