import type { WorkspaceId } from "../data/personas";
import { claims } from "./claims";
import { service } from "./service";
import { lending } from "./lending";
import { kyc } from "./kyc";
import { complaints } from "./complaints";
import type { Scenario } from "./types";

/** One full walkthrough per use case. Cobaltline (the vendor) looks at the claims customer's world. */
export const scenarios: Record<Exclude<WorkspaceId, "cobaltline">, Scenario> = {
  tallowood: claims, saltbush: service, ironbark: lending, wattle: kyc, riverbend: complaints,
};
export const scenarioFor = (ws: WorkspaceId): Scenario => (ws === "cobaltline" ? claims : scenarios[ws]);
export type { Scenario } from "./types";
