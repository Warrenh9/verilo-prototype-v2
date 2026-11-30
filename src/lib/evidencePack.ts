import { buildLedger, commitSeed, hashObject, type LedgerEntry } from "../engine/hash";
import { scoreRun, withConfirmedFailure, type RunInput, type RunResult } from "../engine/scorer";
import type { Scenario } from "../scenarios";

export interface EvidencePack { id: string; seed: string; commitment: string; result: RunResult; scoreHash: string; ledger: LedgerEntry[] }

/** The run inputs, with the scenario's simulated critical failure added when the presenter flips the switch. */
export const runInputFor = (sc: Scenario, simulate: boolean): RunInput =>
  simulate && sc.simulate ? withConfirmedFailure(sc.run, "critical", sc.simulate.trapType) : sc.run;

/** Build the evidence pack: every hash is computed here from the recorded inputs. */
export async function buildEvidencePack(sc: Scenario, simulate = false): Promise<EvidencePack> {
  const inputs = runInputFor(sc, simulate);
  const commitment = await commitSeed(sc.runMeta.seed);
  const result = scoreRun(inputs);
  const scoreHash = await hashObject({ inputs, result });
  const ledger = await buildLedger(sc.ledger(commitment, scoreHash));
  return { id: sc.runMeta.evidencePack, seed: sc.runMeta.seed, commitment, result, scoreHash, ledger };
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
