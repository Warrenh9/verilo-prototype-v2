import { describe, expect, it } from "vitest";
import { scenarios } from ".";
import { scoreRun } from "../engine/scorer";
import { runInputFor } from "../lib/evidencePack";
import { findingsFrom } from "../flow/findings";

const expected = { tallowood: "Approve with conditions", saltbush: "Approve", ironbark: "Reject", wattle: "Insufficient evidence", riverbend: "Approve with conditions" } as const;

describe("one walkthrough per use case", () => {
  for (const [id, sc] of Object.entries(scenarios)) {
    it(`${id}: scores to its scripted decision`, () => {
      expect(scoreRun(sc.run).decision).toBe(expected[id as keyof typeof expected]);
    });
    it(`${id}: primary agent, rule card mapping and detect data line up`, () => {
      expect(sc.agents.some((a) => a.id === sc.primaryAgentId)).toBe(true);
      const ids = new Set(sc.ruleLibrary.map((r) => r.id));
      for (const cards of Object.values(sc.mapping)) for (const c of cards) expect(ids.has(c)).toBe(true);
      for (const d of sc.detected) expect(sc.detectSources.some((s) => s.id === d.sourceId)).toBe(true);
      expect(sc.ruleLibrary.some((r) => r.name === sc.rule.name)).toBe(true);
    });
    if (sc.simulate) it(`${id}: simulated critical failure rejects and shows up as a finding`, () => {
      expect(scoreRun(runInputFor(sc, true)).decision).toBe("Reject");
      const rows = sc.buildCases(true);
      expect(rows.find((r) => r.id === sc.simulate!.caseId)?.failSeverity).toBe("critical");
      expect(findingsFrom(rows, sc)[0].severity).toBe("critical");
    });
  }
});
