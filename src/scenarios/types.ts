import type { Agent } from "../data/agents";
import type { Run } from "../data/runs";
import type { ReviewItem } from "../data/reviews";
import type { RunInput } from "../engine/scorer";
import type { LedgerInput } from "../engine/hash";
import type { CardClause } from "../context/QualifyContext";
import type { CaseRow } from "../flow/decisionCases";
import type { WorkspaceId } from "../data/personas";

export interface Person { name: string; title: string }

/** A presenter-guide stop. */
export interface Stop { path: string; title: string; points: string[]; workspace?: WorkspaceId }

/** What shapes an agent's behaviour, captured so the checks know what the agent was told. */
export interface AgentProfile {
  syncedVia: string;
  lastSynced: string;
  instructions: { version: string; updated: string; summary: string; excerpt: string };
  tools: { name: string; does: string; inTests: "Live (read only)" | "Blocked in tests" | "Recorded, not run" }[];
  knowledge: { name: string; source: string; version: string; items: string }[];
  memory: { kind: string; scope: string; retention: string; note: string };
  model: { label: string; snapshot: string; settings: string };
  guardrails: string[];
}

export interface DetectSource {
  id: string;
  category: "Model and vendor" | "Rules and policies" | "Agent setup" | "Behaviour";
  name: string;
  how: string;
  connectedVia: string;
  frequency: string;
  lastChecked: string;
  status: "Watching" | "Change found" | "Needs access";
}

export interface DetectedChange {
  id: string;
  detected: string;
  sourceId: string;
  agent: string;
  what: string;
  before: string;
  after: string;
  risk: "High" | "Medium" | "Low";
  automatic: string; // what Verilo did on its own
  next: string; // what the user needs to decide
  status: "Action needed" | "Testing" | "Cleared";
}

export interface Schedule { id: string; agent: string; suite: string; when: string; trigger: "Schedule" | "On change"; on: boolean }

export interface ScenarioRule {
  cardId: string;
  name: string;
  version: string;
  docs: { ref: string; title: string; effective: string; note?: string }[];
  fields: { label: string; value: string; source: string }[];
  clauses: CardClause[];
  crossCheck: { agreed: number; field: string; a: string; b: string; cause: string; resolution: string; right: string; wrong: string } | null;
  text: string;
  previews: { trap: string; title: string; description: string; outcome: string; figure?: string; action?: string }[];
}

export interface Scenario {
  id: WorkspaceId;
  useCase: string;
  sector: string;
  people: { policyOwner: Person; modelRisk: Person; auditor: Person };
  reviewers: { name: string; team: string; role: string }[];
  agents: Agent[];
  primaryAgentId: string;
  change: {
    trigger: Run["trigger"];
    headline: string;
    summary: string;
    current: { label: string; snapshot: string };
    candidate: { label: string; snapshot: string };
    decideBy: string;
    forced?: { date: string; label: string };
    whatChanged: { area: string; before: string; after: string }[];
  };
  rule: ScenarioRule;
  /** Other signed rule cards in this workspace, for the library and agent mapping. */
  ruleLibrary: { id: string; name: string; version: string; signer: string; date: string; superseded?: boolean }[];
  /** Agent id → rule card ids it is tested against. */
  mapping: Record<string, string[]>;
  trapTypes: { id: string; family: string; label: string; cases: number }[];
  suiteNote: { critical: number; high: number };
  run: RunInput;
  runMeta: { id: string; seed: string; evidencePack: string; costUsd: string; votes: number; nominated: number; settledPct: string; numbersChecked: number };
  buildCases: (simulate: boolean) => CaseRow[];
  /** The case that flips under "Simulate one critical failure"; absent when the run already fails. */
  simulate?: { caseId: string; trapType: string; text: string; reject: string };
  plain: Record<string, { finding: string; impact?: string }>;
  clauseLabel: (c: string) => string;
  conditionNote?: string;
  meaning: string[];
  reviews: ReviewItem[];
  runs: Run[];
  qualificationRun: Run;
  upcoming: { date: string; title: string; agent: string; kind: "schedule" | "deadline" | "forced" }[];
  ledger: (commitment: string, scoreHash: string) => LedgerInput[];
  detectSources: DetectSource[];
  detected: DetectedChange[];
  schedules: Schedule[];
  guide: Stop[];
}
