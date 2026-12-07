import { useMemo } from "react";
import { useApp } from "../context/AppContext";
import { useQualify } from "../context/QualifyContext";
import { scoreRun, type Decision } from "../engine/scorer";
import { runInputFor } from "../lib/evidencePack";
import { buildCaseRows } from "./decisionCases";
import { findingsFrom } from "./findings";

export const decisionWord: Record<Decision, string> = {
  Approve: "Approved", "Approve with conditions": "Approved with conditions", Reject: "Rejected", "Insufficient evidence": "Insufficient evidence",
};

export const decisionHeadline: Record<Decision, string> = {
  Approve: "Accept the change",
  "Approve with conditions": "Accept the change, and make the fixes below",
  Reject: "Don't use this version yet: fix what went wrong first",
  "Insufficient evidence": "Not enough independent evidence to decide yet",
};

/** Sample cases, score and findings for the current workspace's qualification. */
export function useOutcome() {
  const { scenario: sc } = useApp();
  const q = useQualify();
  const card = q.selectedCard;
  return useMemo(() => {
    // The claims example re-computes its answer keys from whichever card is selected (including one built from loaded PDFs).
    const rows = sc.id === "tallowood" && card ? buildCaseRows(card.card, q.simulate) : sc.buildCases(q.simulate);
    const simRow = sc.simulate ? rows.find((r) => r.id === sc.simulate!.caseId) : undefined;
    const simulated = q.simulate && simRow?.failSeverity === "critical";
    // The simulated failure goes through the real verdict logic and the real scorer.
    const input = runInputFor(sc, simulated);
    const result = scoreRun(input);
    return { sc, rows, input, result, simulated, findings: findingsFrom(rows, sc) };
  }, [sc, card, q.simulate]);
}
