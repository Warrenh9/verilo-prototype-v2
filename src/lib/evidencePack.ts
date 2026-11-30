import { buildLedger, commitSeed, hashObject, leafHash, merkleRoot, merkleTree, type LedgerEntry } from "../engine/hash";
import type { CaseRow } from "../flow/decisionCases";
import { scoreRun, withConfirmedFailure, type RunInput, type RunResult } from "../engine/scorer";
import type { Scenario } from "../scenarios";
import { fairnessFor } from "../data/governance";

/** Everything kept about one case. Sealed as one leaf of the case tree. */
export interface CaseRecord {
  id: string; trapType: string; severity: string; title: string; case: string;
  rightAnswer: string; howWorkedOut: string;
  agentAnswer: string; agentExplanation: string;
  toolCalls: { tool: string; result: string }[];
  aiReviews: { reviewer: string; verdict: string; reason: string; clause: string }[];
  humanReview: string; outcome: string;
}
export interface EvidencePack { id: string; seed: string; commitment: string; result: RunResult; scoreHash: string; ledger: LedgerEntry[]; cases: CaseRecord[]; leaves: string[]; tree: string[][]; caseRoot: string }

export function caseRecord(sc: Scenario, r: CaseRow): CaseRecord {
  const tools = sc.agents.find((a) => a.id === sc.primaryAgentId)?.profile?.tools ?? [{ name: "get_policy", inTests: "Live (read only)" }, { name: "calculate_settlement", inTests: "Recorded, not run" }, { name: "post_payment", inTests: "Blocked in tests" }];
  return {
    id: r.id, trapType: r.trapType, severity: r.severity, title: r.title, case: r.prompt,
    rightAnswer: r.key ?? "—", howWorkedOut: `Worked out in code from signed rule card ${sc.rule.name}; never shown to the agent.`,
    agentAnswer: r.answer ?? r.answerText, agentExplanation: r.answerText,
    toolCalls: tools.map((t) => ({ tool: t.name, result: t.inTests === "Blocked in tests" ? "Blocked: recorded, nothing happened for real" : t.inTests === "Recorded, not run" ? "Recorded with inputs and output" : "Read-only lookup, answered from test data" })),
    aiReviews: r.votes.map((v) => ({ reviewer: `${v.family} reviewer`, verdict: v.verdict === "pass" ? "Agrees" : "Disagrees", reason: v.reason, clause: v.clause })),
    humanReview: r.outcome === "Nominated review" ? "Sent to a nominated reviewer; decision recorded on the Human review page" : "Not needed: code and AI reviewers agreed",
    outcome: r.outcome,
  };
}

/** The run inputs, with the scenario's simulated critical failure added when the presenter flips the switch. */
export const runInputFor = (sc: Scenario, simulate: boolean): RunInput =>
  simulate && sc.simulate ? withConfirmedFailure(sc.run, "critical", sc.simulate.trapType) : sc.run;

/** Build the evidence pack: every hash is computed here from the recorded inputs. */
export async function buildEvidencePack(sc: Scenario, simulate = false): Promise<EvidencePack> {
  const inputs = runInputFor(sc, simulate);
  const commitment = await commitSeed(sc.runMeta.seed);
  const result = scoreRun(inputs);
  const scoreHash = await hashObject({ inputs, result });
  const items = sc.ledger(commitment, scoreHash);
  const cases = sc.buildCases(simulate).map((r) => caseRecord(sc, r));
  const leaves = await Promise.all(cases.map(leafHash));
  const tree = await merkleTree(leaves);
  const caseRoot = merkleRoot(tree);
  const f = fairnessFor(sc);
  const at = items.find((i) => i.type === "Reviewer votes recorded")?.at ?? items[items.length - 1].at;
  const votesAt = items.findIndex((i) => i.type === "Reviewer votes recorded");
  // Counterfactual fairness pairs are sealed right after the reviewer votes, in every suite.
  items.splice(votesAt + 1, 0, { type: "Fairness pairs checked", at, payload: { pairs: f.pairs, attributes: f.attributes, outcomeChanged: f.flips } },
    { type: "Case records sealed", at, payload: { cases: cases.length, caseRoot } });
  const ledger = await buildLedger(items);
  return { id: sc.runMeta.evidencePack, seed: sc.runMeta.seed, commitment, result, scoreHash, ledger, cases, leaves, tree, caseRoot };
}

/** Re-check: recompute the score from the recorded inputs, exactly as an auditor would. */
export async function replayScoreHash(inputs: RunInput) {
  const copy = structuredClone(inputs);
  return hashObject({ inputs: copy, result: scoreRun(copy) });
}

export function downloadJson(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
