import { useApp } from "../context/AppContext";
import { useQualify } from "../context/QualifyContext";
import type { Run } from "../data/runs";
import { useScorecard } from "../flow/scorecard";

/** Every run in this workspace: history, any started by hand, and the walkthrough's test once it finishes, with its overall score. */
export function useRuns(): Run[] {
  const { scenario: sc, manualRuns } = useApp();
  const { runState } = useQualify();
  const total = useScorecard();
  const q: Run = { ...sc.qualificationRun, score: total.overall, decision: total.capped ? "Rejected" : sc.qualificationRun.decision };
  return [...manualRuns, ...(runState === "done" ? [q] : []), ...sc.runs];
}
