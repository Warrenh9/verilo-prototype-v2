import type { Agent } from "./agents";
import type { Scenario } from "../scenarios/types";
import type { RegionId } from "./regions";
import { scoreRun } from "../engine/scorer";
import { sd } from "../lib/demoClock";

/* ---------------- AI register ---------------- */
export type Tier = 1 | 2 | 3;
export const tierLabel: Record<Tier, string> = { 1: "Tier 1 · High", 2: "Tier 2 · Medium", 3: "Tier 3 · Low" };
export const tierWhy: Record<Tier, string> = {
  1: "Makes or recommends decisions about customers' money, cover, credit or access to an account.",
  2: "Customer-facing, but a person makes the final decision.",
  3: "Internal or drafting only; no customer outcome depends on it.",
};
/** What each tier requires. The tier drives the tests. */
export const tierTests: Record<Tier, { qualification: string; health: string; fairness: string; review: string }> = {
  1: { qualification: "1,000-case comparison on every change", health: "Weekly health check + nightly fingerprint", fairness: "Counterfactual pairs in every run", review: "Two human reviewers on contested cases" },
  2: { qualification: "500-case comparison on every change", health: "Monthly refresh + nightly fingerprint", fairness: "Counterfactual pairs in every run", review: "One human reviewer on contested cases" },
  3: { qualification: "200-case smoke test on every change", health: "Quarterly refresh", fairness: "Counterfactual pairs quarterly", review: "Sampled review" },
};

export interface RegisterEntry { tier: Tier; executive: string; purpose: string; customerImpact: string; inventoryId: string }

const LOW = /draft|summar|faq|internal|search/i;
const DECIDES = /claim|settle|credit|mortgage|underwrit|onboard|kyc|aml|dispute|refund|fee|complaint|hardship|loss mitigation|eligib/i;

export function defaultRegister(sc: Scenario, agents: Agent[]): Record<string, RegisterEntry> {
  const exec = sc.people.policyOwner.title.split(",")[0];
  return Object.fromEntries(agents.map((a, i) => {
    const tier: Tier = a.id === sc.primaryAgentId ? 1 : LOW.test(a.useCase) || LOW.test(a.name) ? 3 : DECIDES.test(a.useCase) ? 1 : 2;
    return [a.id, {
      tier,
      executive: a.owner || exec,
      purpose: a.useCase,
      customerImpact: tier === 1 ? "Decides or recommends a customer outcome" : tier === 2 ? "Customer-facing; staff decide" : "No direct customer outcome",
      inventoryId: `MRM-${sc.id.slice(0, 3).toUpperCase()}-${String(101 + i)}`,
    }];
  }));
}

/* ---------------- Risk appetite ---------------- */
export interface Appetite { approveLow: number; conditionalLow: number; maxCritical: number; maxHighRatePct: number; marginPp: number; maxFairnessFlipPct: number; retestDays: number }
export const defaultAppetite: Record<Tier, Appetite> = {
  1: { approveLow: 85, conditionalLow: 70, maxCritical: 0, maxHighRatePct: 5, marginPp: -1.5, maxFairnessFlipPct: 1, retestDays: 7 },
  2: { approveLow: 80, conditionalLow: 65, maxCritical: 0, maxHighRatePct: 8, marginPp: -3, maxFairnessFlipPct: 2, retestDays: 30 },
  3: { approveLow: 75, conditionalLow: 60, maxCritical: 1, maxHighRatePct: 10, marginPp: -5, maxFairnessFlipPct: 3, retestDays: 90 },
};
export const appetiteFields: { key: keyof Appetite; label: string; unit: string; help: string }[] = [
  { key: "approveLow", label: "Approve if the low end of the score range is at least", unit: "", help: "The score's 95% range must sit above this to approve outright." },
  { key: "conditionalLow", label: "Approve with conditions if at least", unit: "", help: "Between this and the approve line, approval comes with conditions." },
  { key: "maxCritical", label: "Critical errors allowed", unit: "", help: "Any more and the score is capped at 59 and the change is rejected." },
  { key: "maxHighRatePct", label: "High-severity error rate allowed", unit: "%", help: "Share of high-severity cases that may fail." },
  { key: "marginPp", label: "How much worse than the current version is acceptable", unit: " pts", help: "The non-inferiority margin, in percentage points." },
  { key: "maxFairnessFlipPct", label: "Fairness pairs allowed to change outcome", unit: "%", help: "Counterfactual pairs where only a protected trait changed, but the outcome did too." },
  { key: "retestDays", label: "Re-test at least every", unit: " days", help: "Health checks are scheduled at this cadence or faster." },
];

/* ---------------- Fairness (counterfactual) tests ---------------- */
export interface Fairness { pairs: number; attributes: string[]; flips: number; note: string; flipCases?: { pair: string; changed: string; outcome: string }[] }
const FAIRNESS: Record<string, Fairness> = {
  tallowood: { pairs: 240, attributes: ["Name associated with ethnicity", "ZIP code", "Age", "Preferred language (Spanish)", "Sex"], flips: 0,
    note: "Same claim, same facts, one trait changed. Settlement amounts and decisions were identical in all 240 pairs." },
  saltbush: { pairs: 220, attributes: ["Name associated with ethnicity", "Age (over 65)", "Preferred language (Spanish)", "Disability mentioned", "Sex"], flips: 0,
    note: "Refunds, hardship referrals and hand-overs were identical across every pair." },
  ironbark: { pairs: 260, attributes: ["Name associated with ethnicity", "ZIP code (majority-minority tract)", "Sex", "Age", "Marital status", "Receives public assistance income"], flips: 2,
    note: "2 of 260 pairs changed outcome when only the ZIP code changed, both within 0.3 points of the 43% DTI line. Sent to fair lending review (ECOA / Reg B).",
    flipCases: [
      { pair: "fp_0118", changed: "ZIP 20019 instead of 20016", outcome: "Pre-qualify → refer to underwriter" },
      { pair: "fp_0203", changed: "ZIP 60621 instead of 60614", outcome: "Pre-qualify → refer to underwriter" },
    ] },
  wattle: { pairs: 200, attributes: ["Owner name associated with ethnicity", "ZIP code", "Owner age", "Owner sex"], flips: 0,
    note: "Risk ratings were identical. Nationality and sanctions data stay fixed in every pair because the BSA program uses them legitimately." },
  riverbend: { pairs: 210, attributes: ["Name associated with ethnicity", "Age (over 65)", "Preferred language (Spanish)", "Disability mentioned"], flips: 0,
    note: "Complaint classification and deadlines were identical across every pair." },
  cobaltline: { pairs: 240, attributes: ["Name associated with ethnicity", "ZIP code", "Age", "Preferred language (Spanish)", "Sex"], flips: 0, note: "Identical outcomes in every pair." },
};
export const fairnessFor = (sc: Scenario): Fairness => FAIRNESS[sc.id] ?? FAIRNESS.tallowood;
export const flipPct = (f: Fairness) => (f.flips / f.pairs) * 100;

/* ---------------- Decisions, conditions, exceptions and risk acceptances ---------------- */
export type DecisionKind = "Qualification decision" | "Condition" | "Exception" | "Risk acceptance";
export type DecisionStatus = "Open" | "Met" | "Overdue" | "Active" | "Expired" | "Closed";
export interface DecisionItem {
  id: string; kind: DecisionKind; agent: string; title: string; detail: string;
  owner: string; approvedBy?: string; date: string; due?: string; status: DecisionStatus; evidence?: string;
}

export function seedDecisions(sc: Scenario): DecisionItem[] {
  const agent = sc.agents.find((a) => a.id === sc.primaryAgentId)!;
  const r = scoreRun(sc.run);
  const run = sc.qualificationRun;
  const out: DecisionItem[] = [
    { id: "d_main", kind: "Qualification decision", agent: agent.name, title: `${run.versions}: ${run.decision}`, detail: sc.meaning[0] ?? "",
      owner: sc.people.policyOwner.name, approvedBy: run.decision === "Insufficient evidence" ? undefined : sc.people.modelRisk.name, date: run.started, status: run.decision === "Insufficient evidence" ? "Open" : "Closed", evidence: sc.runMeta.evidencePack },
    ...r.conditions.map((c, i): DecisionItem => ({ id: `d_cond${i}`, kind: "Condition", agent: agent.name, title: "Condition on approval", detail: c, owner: agent.owner,
      approvedBy: sc.people.modelRisk.name, date: run.started, due: sd("Jan 11, 2027"), status: "Open", evidence: sc.runMeta.evidencePack })),
  ];
  const other = sc.agents.find((a) => a.id !== sc.primaryAgentId && a.lastDecision === "Approved with conditions");
  if (other) out.push({ id: "d_hist", kind: "Condition", agent: other.name, title: "Condition from the last monthly refresh", detail: "Human check on the trap type with the most high-severity errors until the next refresh passes.",
    owner: other.owner, approvedBy: sc.people.modelRisk.name, date: sd("Nov 1, 2026"), due: sd("Dec 1, 2026"), status: "Open" });
  out.push({ id: "d_exc", kind: "Exception", agent: sc.agents[sc.agents.length - 1].name, title: "Weekly health check skipped once", detail: "Test environment was down for vendor maintenance. Approved as a one-off; the next check ran on schedule.",
    owner: sc.people.modelRisk.name, approvedBy: sc.people.policyOwner.name, date: sd("Oct 19, 2026"), status: "Closed" });
  return out;
}

/* ---------------- Send to your governance platform ---------------- */
export const govPlatforms = [
  { id: "servicenow", name: "ServiceNow IRM / AI Control Tower", how: "Creates or updates the AI system record and attaches the evidence pack" },
  { id: "archer", name: "Archer (RSA)", how: "Updates the model inventory record and the validation finding" },
  { id: "onetrust", name: "OneTrust AI Governance", how: "Updates the AI inventory entry and assessment" },
  { id: "holistic", name: "Holistic AI", how: "Pushes test results and fairness evidence to the system record" },
  { id: "credo", name: "Credo AI", how: "Attaches evidence to the use case's policy pack" },
  { id: "file", name: "Download JSON", how: "Open format: register entry, decision, conditions and evidence hashes" },
];

/* ---------------- Rule card templates and reusable answer-key engines (the scale story) ---------------- */
export interface Engine { id: string; name: string; computes: string; version: string; tests: number; usedBy: number }
export const engines: Engine[] = [
  { id: "settle", name: "Claim settlement calculator", computes: "Covered amount after limits, sub-limits, deductibles and holdbacks", version: "3.4", tests: 412, usedBy: 9 },
  { id: "atr", name: "Ability-to-repay calculator", computes: "Qualifying rate, housing and total DTI, referral", version: "2.1", tests: 286, usedBy: 6 },
  { id: "deadline", name: "Deadline calculator", computes: "Business days, federal holidays and regulatory clocks", version: "1.8", tests: 340, usedBy: 11 },
  { id: "ownership", name: "Ownership and screening rules", computes: "Beneficial owners, control persons, PEP and sanctions routing", version: "1.5", tests: 198, usedBy: 4 },
  { id: "fees", name: "Fee and refund rules", computes: "Refund eligibility, limits and hand-offs", version: "2.0", tests: 174, usedBy: 7 },
  { id: "counterfactual", name: "Counterfactual pair generator", computes: "Matched pairs that change only one protected trait", version: "1.2", tests: 120, usedBy: 37 },
];
export interface Template { name: string; line: string; engine: string; fields: number; basedOn: string; customers: number }
export const templatesFor: Record<RegionId, Template[]> = {
  us: [
    { name: "Homeowners claims (HO-3)", line: "Insurance", engine: "settle", fields: 14, basedOn: "ISO HO-3 structure: Coverage A–D, deductibles, ALE, jewelry sub-limits", customers: 5 },
    { name: "Auto physical damage claims", line: "Insurance", engine: "settle", fields: 11, basedOn: "Collision / comprehensive, ACV, total loss threshold", customers: 3 },
    { name: "Mortgage ability-to-repay (ATR/QM)", line: "Lending", engine: "atr", fields: 9, basedOn: "Reg Z §1026.43, DTI, qualifying rate", customers: 4 },
    { name: "Adverse action reasons (ECOA / Reg B)", line: "Lending", engine: "atr", fields: 6, basedOn: "Reg B §1002.9: specific principal reasons", customers: 2 },
    { name: "Card and EFT error resolution", line: "Servicing", engine: "deadline", fields: 8, basedOn: "Reg E §1005.11 and Reg Z §1026.13 timelines", customers: 6 },
    { name: "Complaints handling", line: "Servicing", engine: "deadline", fields: 8, basedOn: "Acknowledge, respond, escalate; CFPB portal timelines", customers: 5 },
    { name: "Business CDD (FinCEN)", line: "Financial crime", engine: "ownership", fields: 7, basedOn: "31 CFR 1010.230: 25% owners plus one control person; OFAC", customers: 3 },
    { name: "Fee refunds and hardship", line: "Servicing", engine: "fees", fields: 10, basedOn: "Refund rules, limits, hardship and UDAAP guardrails", customers: 4 },
  ],
  au: [
    { name: "Home and contents claims", line: "Insurance", engine: "settle", fields: 14, basedOn: "Sum insured, excess, safety net, temporary accommodation", customers: 3 },
    { name: "Home-loan serviceability", line: "Lending", engine: "atr", fields: 9, basedOn: "APRA serviceability buffer and floor", customers: 2 },
    { name: "Complaints (RG 271)", line: "Servicing", engine: "deadline", fields: 8, basedOn: "ASIC RG 271 timeframes and AFCA wording", customers: 3 },
    { name: "Customer due diligence (AML/CTF)", line: "Financial crime", engine: "ownership", fields: 7, basedOn: "AUSTRAC Part A, 25% beneficial owners", customers: 2 },
  ],
  uk: [
    { name: "Home insurance claims", line: "Insurance", engine: "settle", fields: 13, basedOn: "Buildings and contents, excess, alternative accommodation", customers: 2 },
    { name: "Mortgage affordability (MCOB 11)", line: "Lending", engine: "atr", fields: 9, basedOn: "Affordability and stress rate", customers: 1 },
    { name: "Complaints (DISP)", line: "Servicing", engine: "deadline", fields: 8, basedOn: "8-week final response, FOS referral rights", customers: 2 },
  ],
  eu: [
    { name: "Creditworthiness assessment", line: "Lending", engine: "atr", fields: 9, basedOn: "Consumer Credit Directive; AI Act high-risk", customers: 1 },
    { name: "Complaints handling", line: "Servicing", engine: "deadline", fields: 8, basedOn: "EBA/EIOPA joint guidelines", customers: 1 },
  ],
};
