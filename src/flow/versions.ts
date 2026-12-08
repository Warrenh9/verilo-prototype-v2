import type { Scenario } from "../scenarios";

type V = { label: string; snapshot: string };
const SANDBOX = { current: { label: "Sandbox 1.0", snapshot: "sandbox-1.0.0" }, candidate: { label: "Sandbox 1.1", snapshot: "sandbox-1.1.0" } };

/** Current vs candidate versions for the agent being qualified in this workspace. */
export const versionsFor = (sc: Scenario, agentId: string): { current: V; candidate: V } =>
  agentId === "sandbox" ? SANDBOX : { current: sc.change.current, candidate: sc.change.candidate };

/** Agents that can be taken through the full walkthrough: the one with the pending change, plus the offline sandbox. */
export const flowAgentIds = (sc: Scenario) => [sc.primaryAgentId, ...(sc.agents.some((a) => a.id === "sandbox") ? ["sandbox"] : [])];
