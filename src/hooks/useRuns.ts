import { useApp } from "../context/AppContext";
import { useQualify } from "../context/QualifyContext";
import type { Run } from "../data/runs";

/** Every run in this workspace: history, any started by hand, and the walkthrough's qualification once it finishes. */
export function useRuns(): Run[] {
  const { scenario: sc, manualRuns } = useApp();
  const { runState } = useQualify();
  return [...manualRuns, ...(runState === "done" ? [sc.qualificationRun] : []), ...sc.runs];
}
