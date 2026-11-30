import { sd } from "../lib/demoClock";
import type { DetectSource, Schedule } from "./types";

/**
 * The standard set of things Verilo watches for each client. In production each source is a scheduled job
 * (or a webhook) that compares what it finds with the last recorded fingerprint and opens a "detected change".
 */
export function standardSources(o: { modelProvider: string; vendor?: string; policyStore: string; regulator: string; agent: string }): DetectSource[] {
  const today = sd("12 Nov 2026");
  return [
    { id: "model", category: "Model and vendor", name: `${o.modelProvider} model notices`, connectedVia: "Public deprecation pages and model-list API",
      how: "Reads the model provider's published release and retirement pages and its list of available models every day, and matches them against the exact model each agent is pinned to.",
      frequency: "Daily", lastChecked: `${today}, 06:00`, status: "Watching" },
    ...(o.vendor ? [{ id: "vendor", category: "Model and vendor" as const, name: `${o.vendor} releases`, connectedVia: "Verilo Connect plug-in + release notes page",
      how: "The vendor's plug-in tells Verilo about each release before it ships, including the model underneath. Their public release notes are read daily as a back-up.",
      frequency: "On release + daily", lastChecked: `${today}, 06:00`, status: "Watching" as const }] : []),
    { id: "policy", category: "Rules and policies", name: o.policyStore, connectedVia: "Read-only connector (Microsoft Graph)",
      how: "Watches the folder that holds the signed policies. When a document gets a new version, Verilo compares it clause by clause with the signed rule card and lists exactly what moved.",
      frequency: "Every 15 minutes", lastChecked: `${today}, 09:30`, status: "Watching" },
    { id: "regulator", category: "Rules and policies", name: `${o.regulator} updates`, connectedVia: "Public regulator publications",
      how: "New standards, guidance and letters are flagged to the policy owner when they touch a topic covered by a signed rule card. Verilo never changes a rule on its own.",
      frequency: "Daily", lastChecked: `${today}, 06:00`, status: "Watching" },
    { id: "instructions", category: "Agent setup", name: "Instructions (prompts)", connectedVia: "Verilo Connect plug-in",
      how: `A fingerprint of ${o.agent}'s instructions is recorded with every call. A new fingerprint means someone changed the instructions, even by one word.`,
      frequency: "Every call", lastChecked: `${today}, 09:41`, status: "Watching" },
    { id: "tools", category: "Agent setup", name: "Tools and permissions", connectedVia: "Verilo Connect plug-in",
      how: "The list of tools the agent can use, and what each is allowed to do, is compared with the last tested version.",
      frequency: "Every call", lastChecked: `${today}, 09:41`, status: "Watching" },
    { id: "knowledge", category: "Agent setup", name: "Knowledge and context", connectedVia: "Knowledge-base API",
      how: "Checks the version of each document collection the agent reads from. New or edited documents change what the agent knows.",
      frequency: "Hourly", lastChecked: `${today}, 09:00`, status: "Watching" },
    { id: "memory", category: "Agent setup", name: "Memory settings", connectedVia: "Verilo Connect plug-in",
      how: "Compares what the agent remembers, for how long and who it is shared with. A change here can leak one customer's details into another's conversation.",
      frequency: "Daily", lastChecked: `${today}, 06:00`, status: "Watching" },
    { id: "fingerprint", category: "Behaviour", name: "Nightly fingerprint test", connectedVia: "Verilo test harness",
      how: "Runs the same 50 cases every night. If the answers move when nobody announced a change, something changed silently, so Verilo raises it.",
      frequency: "Nightly", lastChecked: `${today}, 02:00`, status: "Watching" },
  ];
}

export function standardSchedules(primary: string, others: string[]): Schedule[] {
  return [
    { id: "s1", agent: "All agents", suite: "Nightly fingerprint · 50", when: "Every night 02:00", trigger: "Schedule", on: true },
    { id: "s2", agent: "All agents", suite: "Weekly health check · 100", when: "Mondays 02:00", trigger: "Schedule", on: true },
    { id: "s3", agent: "All agents", suite: "Monthly refresh · 300", when: "1st of the month", trigger: "Schedule", on: true },
    { id: "s4", agent: "All agents", suite: "Smoke test · 50", when: "Within an hour of any detected change", trigger: "On change", on: true },
    { id: "s5", agent: primary, suite: "Full qualification · 1,000", when: "On any model, vendor, instruction or rule change", trigger: "On change", on: true },
    ...others.map((a, i) => ({ id: `s${6 + i}`, agent: a, suite: "Full qualification · 1,000", when: "On any model, vendor, instruction or rule change", trigger: "On change" as const, on: true })),
  ];
}
