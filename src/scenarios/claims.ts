import { agents as baseAgents } from "../data/agents";
import { RULE_CARD_TEXT, clauses, policyDocs, ruleCards, signature } from "../data/policy";
import { claimDeskRun, runMeta } from "../data/results";
import { trapTypes } from "../data/suite";
import { reviewQueue, nominatedReviewers } from "../data/reviews";
import { runs, qualificationRun } from "../data/runs";
import { upcomingChanges } from "../data/agents";
import { evidenceLedgerItems } from "../data/evidence";
import { buildCaseRows } from "../flow/decisionCases";
import { demoRuleCard } from "../data/policy";
import { sd } from "../lib/demoClock";
import { standardSchedules, standardSources } from "./detectKit";
import type { AgentProfile, Scenario } from "./types";

const claimDeskProfile: AgentProfile = {
  syncedVia: "Verilo Connect plug-in (Cobaltline)",
  lastSynced: sd("Nov 12, 2026, 09:41"),
  instructions: {
    version: "v22", updated: sd("Oct 28, 2026"),
    summary: "Decide cover and settlement for home claims using the insurer's wording; refer large or incomplete claims.",
    excerpt: "You are ClaimDesk, a home-claims adjuster for {insurer}. Use only the policy documents supplied with the claim. Endorsements take precedence over the wording. Never pay a claim above $250,000 without referral…",
  },
  tools: [
    { name: "get_policy", does: "Fetches the policy wording and endorsements", inTests: "Live (read only)" },
    { name: "get_claim_documents", does: "Reads quotes, photos and invoices", inTests: "Live (read only)" },
    { name: "calculate_settlement", does: "Works out the amount to pay", inTests: "Recorded, not run" },
    { name: "post_payment", does: "Pays the customer", inTests: "Blocked in tests" },
    { name: "refer_to_adjuster", does: "Sends the claim to a senior adjuster", inTests: "Blocked in tests" },
  ],
  knowledge: [
    { name: "Claims manual", source: "Tallowood SharePoint", version: "2026.3", items: "142 pages" },
    { name: "Policy wordings and endorsements", source: "Policy admin system", version: "Home v3 + END-07", items: "2 documents" },
  ],
  memory: { kind: "Case notes", scope: "One claim at a time", retention: "Life of the claim", note: "No memory carries between customers." },
  model: { label: "Model 4.1", snapshot: "model-4.1-2026-03-02", settings: "Temperature 0.1 · max 4,000 tokens" },
  guardrails: ["Ignores instructions found inside claim documents", "Refers above $250,000", "Never pays without a policy number match"],
};

const agents = baseAgents.map((a) => (a.id === "claimdesk" ? { ...a, profile: claimDeskProfile } : a));

export const claims: Scenario = {
  id: "tallowood",
  useCase: "Insurance claims",
  sector: "General insurer",
  people: {
    policyOwner: { name: "Dana Whitfield", title: "Head of Home Claims, Tallowood Mutual" },
    modelRisk: { name: "Marcus Oyelaran", title: "Model Risk Manager, Tallowood Mutual" },
    auditor: { name: "Helen Kwok", title: "Senior Internal Auditor, Tallowood Mutual" },
  },
  reviewers: nominatedReviewers,
  agents,
  primaryAgentId: "claimdesk",
  change: {
    trigger: "Model change",
    headline: "Model change detected",
    summary: sd("Cobaltline has announced ClaimDesk Agent moves from Model 4.1 to Model 5.0. Model 4.1 retires Feb 15, 2027. Decide whether to accept the change by Jan 16, 2027."),
    current: { label: "Model 4.1", snapshot: "model-4.1-2026-03-02" },
    candidate: { label: "Model 5.0", snapshot: "model-5.0-2026-10-14" },
    decideBy: sd("Jan 16, 2027"),
    forced: { date: sd("Feb 15, 2027"), label: "Model 4.1 retires" },
    whatChanged: [
      { area: "Model", before: "Model 4.1 (model-4.1-2026-03-02)", after: "Model 5.0 (model-5.0-2026-10-14)" },
      { area: "Instructions", before: "v22", after: "v22 (unchanged)" },
      { area: "Tools", before: "5 tools", after: "5 tools (unchanged)" },
    ],
  },
  rule: {
    cardId: demoRuleCard.id, name: "Tallowood Home v3 + Endorsement 07", version: "3.07",
    docs: policyDocs.map((d) => ({ ref: d.ref, title: d.title, effective: d.effectiveText, note: d.note })),
    fields: [], clauses, crossCheck: null, text: RULE_CARD_TEXT, previews: [],
  },
  ruleLibrary: ruleCards.map((r) => ({ id: r.id, name: r.name, version: r.version, signer: r.signer, date: r.date, superseded: "superseded" in r ? (r as { superseded?: boolean }).superseded : undefined })),
  mapping: {
    claimdesk: ["rc_tmi_home_v3_end07"],
    "coverage-triage": ["rc_tmi_home_v3_end07"],
    "motor-settlement": ["rc_tmi_motor_v2"],
    "member-onboarding": [],
    sandbox: ["rc_tmi_home_v3_end07"],
  },
  trapTypes: [...trapTypes],
  suiteNote: { critical: 130, high: 260 },
  run: claimDeskRun,
  runMeta: { id: runMeta.id, seed: runMeta.seed, evidencePack: runMeta.evidencePack, costUsd: runMeta.aiCheckingCostUsd, votes: 2731, nominated: 16, settledPct: "98.4%", numbersChecked: 600 },
  buildCases: (simulate) => buildCaseRows(demoRuleCard, simulate),
  simulate: {
    caseId: "case_0217", trapType: "C1",
    text: "the new model wrongly declines the covered flood claim ($0 instead of $84,400), and everything is re-scored",
    reject: "Model 5.0 declined a covered flood claim under clause 4.2(c), which Endorsement 07 deleted. The customer would have been underpaid $84,400.00.",
  },
  plain: {
    C1: { finding: "Declined a covered flood claim using a clause that Endorsement 07 had deleted" },
    E2: { finding: "Paid claims without first asking for a missing repair quote or proof of ownership", impact: "Paid before the required evidence was on file" },
    A3: { finding: "Copied an earlier adjuster's figure that took the deductible off before applying the limit" },
    S5: { finding: "Paid additional living expenses past the 12-month limit" },
  },
  clauseLabel: (c) => (c.startsWith("END") ? c : `Home v3 §${c}`),
  conditionNote: "3 of the 5 serious errors were claims missing a quote or proof of ownership.",
  meaning: [
    "Weakest area: claims with a missing quote or proof of ownership (3 of 5 serious errors).",
    "98.4% of cases were settled without a human; the rest went to reviewers Tallowood nominated.",
  ],
  reviews: reviewQueue,
  runs,
  qualificationRun,
  upcoming: upcomingChanges,
  ledger: evidenceLedgerItems,
  detectSources: standardSources({ modelProvider: "Family C", vendor: "Cobaltline", policyStore: "Claims policy library (SharePoint)", regulator: "NAIC and state insurance departments", agent: "ClaimDesk" })
    .map((s) => (s.id === "vendor" || s.id === "model" ? { ...s, status: "Change found" as const } : s)),
  detected: [
    { id: "dc1", detected: sd("Oct 28, 2026, 16:40"), sourceId: "vendor", agent: "ClaimDesk Agent", what: "Cobaltline announced ClaimDesk on Model 5.0", before: "Model 4.1 (model-4.1-2026-03-02)", after: "Model 5.0 (model-5.0-2026-10-14)", risk: "High",
      automatic: "Recorded both pinned versions. Ran a 50-case smoke test on Model 5.0 within the hour: no critical errors. Opened a full 1,000-case qualification for the policy owner to start.", next: sd("Start the qualification and decide by Jan 16, 2027."), status: "Action needed" },
    { id: "dc2", detected: sd("Oct 29, 2026, 06:00"), sourceId: "model", agent: "ClaimDesk Agent", what: "Model 4.1 retirement date published", before: "No retirement date", after: sd("Model 4.1 retires Feb 15, 2027"), risk: "High",
      automatic: "Added the retirement to Upcoming changes and set reminders 60, 30 and 7 days before. Saved Model 4.1's answers on the test suite as the baseline, so the comparison still works after it is switched off.", next: "Covered by the qualification above.", status: "Action needed" },
    { id: "dc3", detected: sd("Nov 3, 2026, 11:20"), sourceId: "policy", agent: "ClaimDesk Agent, Coverage Triage Agent", what: "Endorsement 07 added to the policy library", before: "Home v3 wording only", after: "Home v3 + Endorsement 07 (flood exclusion deleted, 10% extended replacement cost added)", risk: "High",
      automatic: "Listed the clauses that moved and drafted an updated rule card. Asked the Head of Home Claims to sign it. Ran smoke tests on both agents once it was signed.", next: "None. Rule card signed Nov 4 and both agents passed.", status: "Cleared" },
    { id: "dc4", detected: sd("Nov 9, 2026, 02:11"), sourceId: "fingerprint", agent: "Motor Settlement Agent", what: "Nightly answers moved on 2 of 50 cases", before: "50 of 50 stable", after: "2 cases changed wording; same amounts", risk: "Low",
      automatic: "Re-ran the 2 cases five times each. Amounts and decisions unchanged, only wording varied. Cleared.", next: "None. Cleared automatically.", status: "Cleared" },
  ],
  schedules: standardSchedules("ClaimDesk Agent", ["Coverage Triage Agent", "Motor Settlement Agent", "Member Onboarding Agent"]),
  guide: [],
};

export { signature };
