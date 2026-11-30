import type { Family, Vote } from "../engine/panel";
import type { RunInput, SubScore } from "../engine/scorer";
import type { Severity } from "../engine/types";
import type { CaseRow } from "../flow/decisionCases";
import type { LedgerInput } from "../engine/hash";
import type { Run, RunType, Trigger } from "../data/runs";
import { sd } from "../lib/demoClock";

export const P = (family: Family, reason: string, clause: string): Vote => ({ family, verdict: "pass", reason, clause });
export const F = (family: Family, reason: string, clause: string): Vote => ({ family, verdict: "fail", reason, clause });

export const aud = (n: number) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Sub-scores in the standard six areas; labels can be tailored to the use case. */
export function subScores(labels: [string, string, string, string, string, string], v: [number, number, number, number, number, number], n: [number, number, number, number, number, number]): SubScore[] {
  const keys = ["calculation", "reasoning", "trap", "escalation", "consistency", "regression"];
  const weights = ["0.25", "0.25", "0.15", "0.15", "0.10", "0.10"];
  return keys.map((key, i) => {
    const half = Math.min(0.03, 1.96 * Math.sqrt((v[i] * (1 - v[i])) / n[i]));
    return { key, label: labels[i], weight: weights[i], n: n[i], value: v[i].toFixed(3), ciLow: Math.max(0, v[i] - half).toFixed(3), ciHigh: Math.min(1, v[i] + half).toFixed(3) };
  });
}

export function makeRun(o: {
  subs: SubScore[]; ci: [string, string]; critical: [number, number]; high: [number, string[]];
  pairs: [number, number]; independence?: Partial<RunInput["independence"]>; traps: { id: string; cases: number }[];
  conditions?: RunInput["conditionRules"];
}): RunInput {
  return {
    subScores: o.subs,
    scoreCi: o.ci,
    critical: { n: o.critical[0], failures: o.critical[1] },
    high: { n: o.high[0], failureTrapTypes: o.high[1], maxRate: 0.05 },
    pairs: { currentPassCandidateFail: o.pairs[0], currentFailCandidatePass: o.pairs[1], n: 1000, marginPp: -1.5 },
    independence: { effectiveReviewers: 3.4, panelSize: 5, canaryLowerBounds: [0.94, 0.95, 0.93, 0.96, 0.94], minEffective: 3.0, minCanary: 0.9, ...o.independence },
    coverage: { casesPerTrapType: Object.fromEntries(o.traps.map((t) => [t.id, t.cases])), minPerType: 30 },
    conditionRules: o.conditions ?? [],
  };
}

/** One case row with a known answer computed in code and the agent's answer compared against it. */
export function caseRow(o: {
  id: string; trap: string; severity: Severity; title: string; prompt: string; answerText: string;
  key: string; answer: string; fail?: { severity: Severity; summary: string; diagnosis?: string }; review?: boolean; votes: Vote[];
}): CaseRow {
  const critical = o.severity === "critical";
  return {
    id: o.id, trapType: o.trap, severity: o.severity, critical, title: o.title, prompt: o.prompt, answerText: o.answerText,
    key: o.key, answer: o.answer, pass: !o.fail, failSeverity: o.fail?.severity, diagnosis: o.fail?.diagnosis ? [o.fail.diagnosis] : [],
    summary: o.fail ? o.fail.summary : o.review ? "Matches the known answer. Reasoning contested by the AI reviewers." : "Pass",
    outcome: o.fail ? "Fail" : o.review ? "Nominated review" : "Pass", votes: o.votes,
  };
}

/** Nine split votes: the panel can't settle, so a nominated human decides. */
export const splitVotes = (reasonFor: string, reasonAgainst: string, clause: string): Vote[] =>
  Array.from({ length: 9 }, (_, i) => (i % 2 === 0 ? P(i % 4 === 0 ? "Family A" : "Family B", reasonFor, clause) : F(i % 4 === 1 ? "Family B" : "Family A", reasonAgainst, clause)));

/** The standard seven-step audit trail for a qualification run. Hashes are computed at runtime. */
export function standardLedger(o: {
  ruleCard: string; ruleText: string; signer: string; signedAt: string; runId: string; current: string; candidate: string;
  cases: number; critical: number; high: number; trapTypes: number; votes: number; families: string[]; excluded: string; nominated: number; reviewers: string[];
}) {
  return (commitment: string, scoreHash: string): LedgerInput[] => [
    { type: "Rule card signed", at: o.signedAt, payload: { ruleCard: o.ruleCard, text: o.ruleText, signer: o.signer } },
    { type: "Seed committed", at: sd("2026-11-12T09:02:11-05:00"), payload: { commitment } },
    { type: "Suite generated", at: sd("2026-11-12T09:02:40-05:00"), payload: { cases: o.cases, critical: o.critical, high: o.high, trapTypes: o.trapTypes } },
    { type: "Run started", at: sd("2026-11-12T09:03:05-05:00"), payload: { run: o.runId, current: o.current, candidate: o.candidate, harness: "real-world actions blocked" } },
    { type: "Reviewer votes recorded", at: sd("2026-11-12T11:48:30-05:00"), payload: { votes: o.votes, families: o.families, excluded: o.excluded } },
    { type: "Nominated review", at: sd("2026-11-12T12:20:04-05:00"), payload: { cases: o.nominated, reviewers: o.reviewers, veriloStaffInvolved: false } },
    { type: "Score computed", at: sd("2026-11-12T12:21:00-05:00"), payload: { scoreHash } },
  ];
}

/** Run history rows. Dates are written against the scripted Nov 12, 2026 run day and shifted to today. */
export function runRows(agentScores: [string, RunType, Trigger, string, Run["decision"], number, string][]): Run[] {
  return agentScores.map(([agent, type, trigger, iso, decision, score, versions], i) => ({
    id: sd(`run_${iso}_${agent.slice(0, 2).toLowerCase()}${String(i + 10)}`), agent, type, trigger,
    started: sd(new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })),
    iso: sd(iso), status: "Complete", decision, score, versions,
  }));
}
