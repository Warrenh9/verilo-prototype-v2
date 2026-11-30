import type { Severity } from "../engine/types";
import type { CaseRow } from "./decisionCases";
import type { Scenario } from "../scenarios";

export interface Finding { trap: string; finding: string; clause: string; impact: string; severity: Severity; count: number }

const rank: Record<Severity, number> = { critical: 3, high: 2, medium: 1, low: 0 };

/** Group the failed sample cases into findings, most severe first, in the workspace's own plain-English wording. */
export function findingsFrom(rows: CaseRow[], sc: Pick<Scenario, "plain" | "clauseLabel">): Finding[] {
  const groups = new Map<string, CaseRow[]>();
  for (const r of rows) if (r.outcome === "Fail") groups.set(r.trapType, [...(groups.get(r.trapType) ?? []), r]);
  return [...groups.entries()]
    .map(([trap, rs]) => {
      const p = sc.plain[trap];
      const severity = rs.map((r) => r.failSeverity ?? r.severity).sort((a, b) => rank[b] - rank[a])[0];
      const clause = rs[0].votes.find((v) => v.verdict === "fail")?.clause ?? rs[0].votes[0]?.clause ?? "—";
      return {
        trap, severity, count: rs.length, clause: sc.clauseLabel(clause),
        finding: p?.finding ?? rs[0].title,
        impact: p?.impact ?? rs.map((r) => r.summary).join("; "),
      };
    })
    .sort((a, b) => rank[b.severity] - rank[a.severity]);
}
