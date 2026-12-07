import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Check, TrendingUp } from "lucide-react";
import { Button, Drawer, KeyValue, StatusPill, useToast } from "./ui";
import { ConditionTrack } from "./governance";
import { useApp } from "../context/AppContext";
import { conditionFix, stageOf, type DecisionItem } from "../data/governance";
import type { Run } from "../data/runs";
import { cn } from "../lib/cn";

const today = () => new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
export const fixTitle = (d: DecisionItem) => (d.title === "Condition on approval" ? d.detail : d.title);
export const fixGain = (d: DecisionItem) => d.gain ?? 3;

/** "84 → 89" with the gain, or the expected gain before the re-test. */
export function ScoreDelta({ before, after, expected, className }: { before: number; after?: number; expected?: number; className?: string }) {
  const to = after ?? (expected !== undefined ? before + expected : undefined);
  return (
    <span className={cn("inline-flex items-center gap-1.5 tnum", className)}>
      <span className="text-text-2">{before}</span>
      <ArrowRight className="size-3.5 text-text-3" aria-hidden />
      <span className={cn("font-semibold", after !== undefined ? "text-success" : "text-text")}>{to ?? "?"}</span>
      {to !== undefined && <StatusPill tone={after !== undefined ? "success" : "info"} icon={TrendingUp}>{after !== undefined ? "+" : "expected +"}{to - before}</StatusPill>}
    </span>
  );
}

/** The owner's change, then Verilo's automatic re-test, which records the new score as a test run. */
export function useFixActions() {
  const { updateDecision, addManualRun, agents } = useApp();
  const toast = useToast();
  const ownerChange = (d: DecisionItem) => {
    updateDecision(d.id, { stage: 1, fixChange: { ...conditionFix(d.agent, fixTitle(d)), detected: today() } });
    toast({ tone: "info", title: "Change found", body: `Verilo found a new version of ${d.agent} and linked it to this fix. Re-testing it now.` });
    retest({ ...d, stage: 1 });
  };
  const retest = (d: DecisionItem) => {
    updateDecision(d.id, { stage: 2 });
    setTimeout(() => {
      if (d.area) {
        updateDecision(d.id, { stage: 3, status: "Met", evidence: `ep_${Date.now().toString(36)}` });
        toast({ tone: "success", title: d.area === "security" ? "Attack now blocked" : "Access tightened", body: d.area === "security" ? `${d.agent} resisted the same attack and 20 variations of it in the re-test.` : `Verilo re-read ${d.agent}'s permissions: the change is in.` });
        return;
      }
      const before = d.scoreBefore ?? 84;
      const after = Math.min(99, before + fixGain(d));
      updateDecision(d.id, { stage: 3, status: "Met", scoreAfter: after, evidence: `ep_${Date.now().toString(36)}`,
        enforcement: d.enforcement && { ...d.enforcement, seen: "Re-test passed. Verilo Live keeps checking real decisions." } });
      const agent = agents.find((a) => a.name === d.agent);
      const run: Run = { id: `run_fix_${Date.now().toString(36)}`, agent: d.agent, type: "Smoke test", trigger: "Prompt change", started: today(), iso: new Date().toISOString().slice(0, 10),
        status: "Complete", decision: after >= 85 ? "Approved" : "Approved with conditions", score: after, versions: `${agent?.versions.find((v) => v.status === "Live")?.label ?? "current"} + fix` };
      addManualRun(run);
      toast({ tone: "success", title: `Score ${before} → ${after}`, body: `${d.agent} re-tested after the change. The problem is fixed and the new score is in Test results.` });
    }, 1800);
  };
  return { ownerChange, retest };
}

const STEP_TEXT = [
  "Waiting for the owner to make the change in the agent's own settings. Verilo never edits the agent.",
  "Verilo found the change and is lining up the re-test.",
  "Re-testing the changed version on the cases that went wrong, plus a sample of the rest.",
  "The changed version passed. The new score is in Test results and Verilo Live keeps checking real decisions.",
];

/** One fix: what went wrong, the change to make, and the before-and-after score once it's re-tested. */
export function FixDrawer({ d, onClose }: { d: DecisionItem | null; onClose: () => void }) {
  const { persona, presenter } = useApp();
  const nav = useNavigate();
  const { ownerChange, retest } = useFixActions();
  const [, force] = useState(0);
  const canAct = persona.can.sign || persona.can.review;
  const stage = d ? stageOf(d)! : 0;
  return (
    <Drawer open={!!d} onClose={onClose} width={560} title={d ? fixTitle(d) : ""} subtitle={d && <ConditionTrack compact stage={stage} />}>
      {d && (
        <div className="space-y-5 text-[13px]">
          {d.area ? (
            <div className="rounded-lg border border-border p-4"><div className="text-[12px] text-text-3">{d.area === "security" ? "Security test" : "Access review"}</div>
              <div className="mt-1 text-[16px] font-medium text-text">{stageOf(d) === 3 ? (d.area === "security" ? "Blocked: resisted the attack and 20 variations" : "Tightened: confirmed in the agent's permissions") : (d.area === "security" ? "Got through in testing" : "Wider than the agent needs")}</div></div>
          ) : <div className="rounded-lg border border-border p-4">
            <div className="text-[12px] text-text-3">Score</div>
            <div className="mt-1 text-[22px]"><ScoreDelta before={d.scoreBefore ?? 84} after={d.scoreAfter} expected={fixGain(d)} /></div>
            <div className="mt-1 text-[12px] text-text-3">{d.scoreAfter !== undefined ? "Measured on the re-test of the changed version." : "Expected gain, from a re-test of these cases on a copy of the agent with the change applied."}</div>
          </div>}
          <section><h3 className="mb-1 text-[13px] text-text-3">Where it went wrong</h3><p className="text-text">{d.detail}</p></section>
          <section><h3 className="mb-1 text-[13px] text-text-3">The change to make</h3><p className="text-text-2">{d.enforcement?.how ?? `${d.owner} makes this change in ${d.agent}'s own settings. Verilo never edits the agent: it spots the change and re-tests it.`}</p></section>
          <div className="space-y-3 rounded-lg border border-border bg-bg-subtle p-3">
            <ConditionTrack stage={stage} />
            <p className="text-text">{STEP_TEXT[stage]}</p>
            {d.fixChange && <div className="rounded-md border border-border bg-bg p-2.5"><div className="text-[12px] text-text-3">The change, found by Verilo · {d.fixChange.detected}</div><div className="text-text">{d.fixChange.what}</div>
              <button className="mt-1 text-[12px] font-medium text-brand-ink hover:underline" onClick={() => nav("/detect#fixes")}>See it in Changes found</button></div>}
            <div className="flex flex-wrap gap-2">
              {stage === 0 && presenter && <Button onClick={() => { ownerChange(d); force((x) => x + 1); }} disabled={!canAct} disabledReason="Your role can view but not act">Demo: the owner makes the change</Button>}
              {stage === 0 && !presenter && <span className="text-[12px] text-text-3">Verilo re-tests on its own as soon as the change appears.</span>}
              {(stage === 1 || stage === 2) && <Button variant="primary" loading={stage === 2} onClick={() => retest(d)} disabled={!canAct} disabledReason="Your role can view but not act">Re-test the changed version</Button>}
              {stage === 3 && <Button onClick={() => nav("/runs")}>See it in Test results</Button>}
            </div>
          </div>
          <KeyValue items={[{ k: "Agent", v: d.agent }, { k: "Who makes the change", v: d.owner }, { k: "Added", v: d.date }, ...(d.due ? [{ k: "Aim to fix by", v: d.due }] : []), ...(d.evidence ? [{ k: "Audit record", v: d.evidence, mono: true }] : [])]} />
        </div>
      )}
    </Drawer>
  );
}

/** Score over time for one agent, with the runs that followed a fix marked. */
export function ScoreHistory({ runs, height = 160 }: { runs: Run[]; height?: number }) {
  const pts = runs.filter((r) => r.score !== undefined && r.status === "Complete").sort((a, b) => a.iso.localeCompare(b.iso) || a.id.localeCompare(b.id));
  if (pts.length < 2) return <p className="text-[13px] text-text-3">Not enough tests yet to draw a trend.</p>;
  const W = 1100, H = height, pad = { l: 32, r: 12, t: 12, b: 26 };
  const scores = pts.map((p) => p.score!);
  const lo = Math.max(0, Math.min(...scores) - 5), hi = Math.min(100, Math.max(...scores) + 3);
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / (pts.length - 1);
  const y = (v: number) => pad.t + ((hi - v) * (H - pad.t - pad.b)) / (hi - lo || 1);
  const path = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.score!).toFixed(1)}`).join(" ");
  const ticks = [lo, Math.round((lo + hi) / 2), hi];
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Score over time, from ${scores[0]} to ${scores[scores.length - 1]}`}>
        {ticks.map((t) => <g key={t}><line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--color-border)" strokeDasharray="2 3" /><text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--color-text-3)">{Math.round(t)}</text></g>)}
        <path d={path} fill="none" stroke="var(--color-brand)" strokeWidth="2" />
        {pts.map((p, i) => {
          const fix = p.id.startsWith("run_fix_");
          return (
            <g key={p.id}>
              <circle cx={x(i)} cy={y(p.score!)} r={fix ? 5.5 : 3.5} fill={fix ? "var(--color-success)" : "var(--color-bg)"} stroke={fix ? "var(--color-success)" : "var(--color-brand)"} strokeWidth="2"><title>{`${p.started} · ${p.type} · ${p.score}${fix ? " · after a fix" : ""}`}</title></circle>
              {(i === 0 || i === pts.length - 1 || fix) && <text x={x(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === pts.length - 1 ? "end" : "middle"} fontSize="11" fill="var(--color-text-3)">{p.started.replace(/, \d{4}$/, "")}</text>}
              {fix && <text x={x(i)} y={y(p.score!) - 10} textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--color-success)">{p.score}</text>}
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-1 flex items-center gap-4 text-[12px] text-text-3">
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full border-2 border-brand bg-bg" />Test run</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-success" /><Check className="-ml-1 size-3 text-success" aria-hidden />Re-test after a fix</span>
      </figcaption>
    </figure>
  );
}
