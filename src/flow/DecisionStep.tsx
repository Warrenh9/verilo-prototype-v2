import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCircle2, CircleCheck, CircleX, FileCheck2, FileDown, RefreshCw, Send } from "lucide-react";
import { Badge, Button, Callout, Card, ConfidenceBar, DataTable, Drawer, KeyValue, Modal, Mono, ScoreRing, StatusPill, Switch, useToast } from "../components/ui";
import { DecisionPill } from "../components/domain";
import { NonInferiorityChart, PanelChart } from "../components/charts";
import { useQualify } from "../context/QualifyContext";
import { useApp } from "../context/AppContext";
import { runPanel } from "../engine/panel";
import type { CaseRow } from "./decisionCases";
import { decisionHeadline, decisionWord, useOutcome } from "./outcome";
import { versionsFor } from "./versions";
import { cn } from "../lib/cn";
import { FairnessCard, FixSuggestion, GovExportButton } from "../components/governance";
import { fairnessFor, fixFor } from "../data/governance";
import { ScoreDelta } from "../components/improve";
import { CaseReplay } from "../components/testWorld";
import { SecuritySection } from "../components/security";
import { HandoffSection, LongConvoCard } from "../components/chains";
import type { Finding } from "./findings";
import { tierLabel } from "../data/governance";

export { decisionWord };
const SEV: Record<string, string> = { critical: "Critical", high: "High", medium: "Medium", low: "Low" };

export function DecisionStep() {
  const q = useQualify();
  const nav = useNavigate();
  const toast = useToast();
  const { simulate, setSimulate } = q;
  const [detail, setDetail] = useState(false);
  const [open, setOpen] = useState<CaseRow | null>(null);
  const [sendOpen, setSendOpen] = useState(false);
  const { scenario: sc, agents, workspace, appetite, register, presenter, decisions, addDecision, addManualRun, persona } = useApp();
  const [improve, setImprove] = useState<"idle" | "running" | "done">("idle");
  const [full, setFull] = useState(false);
  const [approver, setApprover] = useState(sc.reviewers[0].name);
  const card = q.selectedCard!;
  const { rows, result, findings, input } = useOutcome();
  const reject = result.decision === "Reject";
  const insufficient = result.decision === "Insufficient evidence";
  const agent = agents.find((a) => a.id === q.agentId) ?? agents[0];
  const v = versionsFor(sc, agent.id);
  const ni = result.nonInferiority;
  const fairness = fairnessFor(sc);
  const failedGate = result.gates.find((g) => !g.pass);
  const rejectText = simulate && sc.simulate ? sc.simulate.reject : findings[0] ? `${findings[0].finding}${findings[0].count > 1 ? ` (${findings[0].count} cases)` : ""}.` : failedGate?.detail;
  const pairsWord = ni.pass ? (ni.diffPp >= 0 ? <span className="text-success">Yes.</span> : <span className="text-warning">Yes, but only just.</span>) : <span className="text-danger">No.</span>;

  const fixable = findings.filter((x) => fixFor(sc.id, x.trap));
  const gainOf = (x: Finding) => x.severity === "critical" ? (result.capped ? Math.max(6, Math.round(Number(result.rawScore)) - result.score) : 6) : x.severity === "high" ? 3 : x.severity === "medium" ? 2 : 1;
  const expected = Math.min(99, result.score + fixable.reduce((n, x) => n + gainOf(x), 0));
  const examples = (trap: string) => rows.filter((r) => r.trapType === trap && r.outcome === "Fail").slice(0, 3);

  // Viewing the results settles the detected change: Detect shows it as tested. No separate decision to record.
  useEffect(() => {
    const change = sc.detected.find((d) => d.agent.startsWith(agent.name) && d.status === "Action needed");
    if (change && !decisions.some((x) => x.changeId === change.id)) addDecision({ id: `d_q_${sc.id}`, kind: "Qualification decision", agent: agent.name, title: `Tested: ${v.candidate.label} scored ${result.score}`,
      detail: `Full test of ${v.candidate.label} against ${v.current.label}.`, owner: persona.name, date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }), status: "Closed", evidence: sc.runMeta.evidencePack, changeId: change.id });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const retestAfterFix = () => {
    setImprove("running");
    setTimeout(() => {
      setImprove("done");
      const today = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      addManualRun({ id: `run_fix_${Date.now().toString(36)}`, agent: agent.name, type: "Full test", trigger: "Prompt change", started: today, iso: new Date().toISOString().slice(0, 10), status: "Complete",
        decision: expected >= 85 ? "Approved" : "Approved with conditions", score: expected, versions: `${v.candidate.label} + fixes` });
      fixable.forEach((x, i) => { const f = fixFor(sc.id, x.trap)!; addDecision({ id: `d_fixed_${x.trap}_${i}`, kind: "Condition", agent: agent.name, title: x.finding, detail: f.change, owner: f.who, date: today, status: "Met", stage: 3,
        scoreBefore: result.score, gain: expected - result.score, scoreAfter: expected }); });
      toast({ tone: "success", title: `Score ${result.score} → ${expected}`, body: `${agent.name} re-tested after the changes. ${fixable.length} problem${fixable.length > 1 ? "s" : ""} fixed.` });
    }, 2200);
  };

  useEffect(() => {
    if (q.sealed) return;
    q.setSealed(true);
    toast({ tone: "success", title: `Audit record sealed and a copy sent to ${workspace.name}.`, body: sc.runMeta.evidencePack });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="space-y-6">
      {card.origin === "loaded" && <Callout tone="info" title="Agent results: scripted demo run">Code verdicts in the cases table use the rulebook built from your documents. Agent answers, votes and the overall score are scripted.</Callout>}

      <Card padded={false}>
        <div className="grid grid-cols-1 gap-6 p-6 md:grid-cols-[auto_1fr]">
          <div className="flex flex-col items-center gap-3">
            <ScoreRing score={result.score} label={result.capped ? "Capped" : `Likely range ${result.displayRange[0]}–${result.displayRange[1]}`} tone={reject ? "danger" : "brand"} />
            <StatusPill tone={reject ? "danger" : result.decision === "Approve" ? "success" : insufficient ? "info" : "warning"} className="h-7 px-3 text-[13px]">{result.decision === "Approve with conditions" ? "Approved, fixes to make" : decisionWord[result.decision]}</StatusPill>
          </div>
          <div className="min-w-0">
            <div className="text-[13px] text-text-3">{agent.name} · {v.candidate.label} vs {v.current.label}</div>
            <h2 className="mt-1 text-[20px]">{decisionHeadline[result.decision]}</h2>
            <p className="mt-2 max-w-2xl text-[13px]">
              {result.capped
                ? <>Score capped at <b>{result.score}</b> out of 100 because of one confirmed critical error. Before the cap it would have scored {result.rawScore}.</>
                : <>Score <b>{result.score}</b> out of 100, likely between {result.displayRange[0]} and {result.displayRange[1]}{detail && <> (bootstrap 95% CI <Mono>{result.ciDetail[0]}–{result.ciDetail[1]}</Mono>)</>}.</>}
              {" "}This is measured evidence with a confidence range for your model validation, not a guarantee.
            </p>
            <p className="mt-1 text-[12px] text-text-3">Measured against the {tierLabel[register[agent.id]?.tier ?? 1]} risk appetite, signed off by {appetite.signedBy} on {appetite.signedAt}.</p>
            {reject && <div className="mt-3"><Callout tone="danger" title={result.capped ? `${input.critical.failures === 1 ? "One confirmed critical error caps" : `${input.critical.failures} confirmed critical errors cap`} the score, whatever the other cases show.` : "The change did not pass."}>{rejectText}</Callout></div>}
            {insufficient && <div className="mt-3"><Callout tone="info" title="Verilo won't give a verdict on evidence it can't stand behind.">{failedGate?.detail} {sc.meaning[0]}</Callout></div>}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button variant="primary" icon={FileCheck2} onClick={() => nav("/evidence")}>Open audit log</Button>
              <Button icon={FileDown} onClick={() => nav("/report")}>Download board report</Button>
            </div>
            {sc.simulate && presenter && (
              <div className="mt-4 rounded-lg border border-border bg-bg-subtle px-4 py-3">
                <Switch checked={simulate} onChange={setSimulate} label={<span><span className="font-medium text-text">Simulate one critical failure</span>: {sc.simulate.text}</span>} />
              </div>
            )}
          </div>
        </div>
      </Card>

      {findings.length > 0 && (
        <Card title="Where it went wrong" actions={<span className="text-[12px] text-text-3">{findings.length} problem{findings.length > 1 ? "s" : ""} from the {rows.length} sample cases · amounts checked by code</span>}>
          <ul className="space-y-3">
            {findings.map((x) => (
              <li key={x.trap} className="flex flex-wrap items-start gap-3 rounded-lg border border-border p-3">
                <StatusPill tone={x.severity === "critical" ? "danger" : x.severity === "high" ? "warning" : "neutral"}>{SEV[x.severity]}</StatusPill>
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-medium text-text">{x.finding}{x.count > 1 && <span className="font-normal text-text-3"> · {x.count} cases</span>}</div>
                  <div className="mt-0.5 text-[13px] text-text-2">{x.impact}</div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] text-text-3">See it happen:
                    {examples(x.trap).map((r) => <button key={r.id} onClick={() => setOpen(r)} className="rounded-md border border-border px-1.5 py-0.5 font-mono text-[11px] text-brand-ink hover:bg-bg-subtle">{r.id}</button>)}
                  </div>
                </div>
                {fixFor(sc.id, x.trap) && <span className="text-[12px] font-medium text-success">Fix below · expected +{gainOf(x)}</span>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {fixable.length > 0 && (
        <Card title="How to fix it" actions={<span className="text-[12px] text-text-3">Changes within your control</span>}>
          <p className="mb-3 text-[13px] text-text-3">For each problem, Verilo looks at what the failing cases have in common and points to the setting that caused it: the agent's instructions, its knowledge, a tool or platform setting, or a routing rule. Your team makes the change; Verilo spots it and re-tests on its own.</p>
          <div className="space-y-3">{fixable.map((x) => <FixSuggestion key={x.trap} trap={x.trap} finding={x.finding} scoreBefore={result.score} gain={gainOf(x)} />)}</div>
        </Card>
      )}

      {fixable.length > 0 && (
        <Card highlight title={<span className="inline-flex items-center gap-2"><RefreshCw className="size-4" aria-hidden />Score after the fixes</span>}>
          {improve === "done" ? (
            <div className="space-y-3">
              <div className="text-[24px]"><ScoreDelta before={result.score} after={expected} /></div>
              <ul className="space-y-1.5 text-[13px]">{fixable.map((x) => <li key={x.trap} className="flex items-center gap-2 text-text"><CheckCircle2 className="size-4 text-success" aria-hidden />Fixed: {x.finding}</li>)}</ul>
              <p className="text-[12px] text-text-3">The changed version was re-tested on the same cases. The new score is in Test results and on the agent's score history.</p>
              <div className="flex flex-wrap gap-2"><Button onClick={() => nav("/runs")}>See it in Test results</Button><Button variant="ghost" onClick={() => nav(`/agents/${agent.id}`)}>Score history</Button></div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="text-[13px] text-text-2">Score now, and expected once {fixable.length === 1 ? "this fix is" : `these ${fixable.length} fixes are`} made</div>
                <div className="mt-1 text-[24px]"><ScoreDelta before={result.score} expected={expected - result.score} /></div>
                <p className="mt-1 max-w-xl text-[12px] text-text-3">When your team changes the agent, Verilo spots the new version and re-tests it automatically. The score updates here and in Test results.</p>
              </div>
              {presenter
                ? <Button variant="primary" icon={RefreshCw} loading={improve === "running"} onClick={retestAfterFix}>Demo: make the changes and re-test</Button>
                : <Button icon={RefreshCw} loading={improve === "running"} onClick={retestAfterFix}>I've made the changes: re-test now</Button>}
            </div>
          )}
        </Card>
      )}

      <HandoffSection />

      <SecuritySection agentId={agent.id} />

      <LongConvoCard />

      {fairness.flips > 0 && <FairnessCard compact />}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-bg px-4 py-3">
        <div className="text-[13px] text-text-2">{full ? "Showing everything behind the recommendation." : "The score breakdown, every check, the old-versus-new comparison, fairness and each test case with its step-by-step replay."}</div>
        <Button onClick={() => setFull(!full)}>{full ? "Hide the full detail" : "See the full detail"}</Button>
      </div>

      {full && (<>
      <div className="flex flex-wrap gap-2">
        <Button icon={Send} onClick={() => setSendOpen(true)}>Send to nominated approver</Button>
        <GovExportButton />
      </div>
      <div className="flex justify-end">
        <Switch checked={detail} onChange={setDetail} label="Show technical detail" />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="Pass/fail checks">
          <ul className="space-y-3">
            {result.gates.map((g) => (
              <li key={g.key} className="flex gap-3">
                {g.pass ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-hidden /> : <CircleX className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden />}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[14px] font-medium text-text">{g.label}<StatusPill tone={g.pass ? "success" : "danger"}>{g.pass ? "Pass" : "Fail"}</StatusPill></div>
                  <div className="text-[13px] text-text-3">{g.detail}</div>
                  {detail && <div className="mt-0.5 font-mono text-[11px] text-text-3">{g.technical}</div>}
                </div>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Score breakdown">
          {input.subScores.map((s) => (
            <ConfidenceBar key={s.key} label={s.label} weight={detail ? `×${s.weight}` : undefined} value={Number(s.value)} low={Number(s.ciLow)} high={Number(s.ciHigh)} min={0.8} max={1} format={detail ? undefined : (v) => `${(v * 100).toFixed(1)}%`} />
          ))}
          <p className="mt-2 text-[12px] text-text-3">{detail ? "Point estimate with 95% interval; weights shown after each label. n from {Math.min(...input.subScores.map((s) => s.n))} to {Math.max(...input.subScores.map((s) => s.n))} per area." : "Share of cases right in each area. The shaded bar is the likely range."}</p>
        </Card>
      </div>

      <Card title={`Is ${v.candidate.label} at least as good as ${v.current.label}?`}>
        <NonInferiorityChart detail={detail} diff={result.nonInferiority.diffPp} lower={result.nonInferiority.lowerPp} se={result.nonInferiority.sePp} margin={result.nonInferiority.marginPp} />
        <div className="mt-3 text-[13px]">On the same {input.pairs.n.toLocaleString()} cases, {v.current.label} got <b className="tnum">{input.pairs.currentPassCandidateFail}</b> right that {v.candidate.label} got wrong, and {v.candidate.label} got <b className="tnum">{input.pairs.currentFailCandidatePass}</b> right that {v.current.label} got wrong. {pairsWord}{detail && <> McNemar p = <Mono>{result.nonInferiority.pValue.toFixed(2)}</Mono>.</>}</div>
      </Card>

      <FairnessCard />

      <Card title="Cases" padded={false} actions={<span className="text-[12px] text-text-3">Sample of {rows.length} from {input.pairs.n.toLocaleString()} · checked against the answer key in code</span>}>
        <DataTable<CaseRow> rows={rows} rowKey={(r) => r.id} onRowClick={setOpen} pageSize={12}
          filters={[
            { key: "trap", label: "Test type", options: [...new Set(rows.map((r) => r.trapType))].sort(), get: (r) => r.trapType },
            { key: "sev", label: "Severity", options: ["Critical", "High", "Medium"], get: (r) => SEV[r.severity] },
            { key: "out", label: "Outcome", options: ["Pass", "Fail", "Nominated review"], get: (r) => r.outcome },
          ]}
          columns={[
            { key: "id", header: "Case", nowrap: true, render: (r) => <Mono>{r.id}</Mono> },
            { key: "trap", header: "Test type", render: (r) => <Badge>{r.trapType}</Badge> },
            { key: "title", header: "Scenario", render: (r) => <span className="text-text">{r.title}</span> },
            { key: "sev", header: "Severity", render: (r) => SEV[r.severity] },
            { key: "verdict", header: "Result", render: (r) => <span className={cn(!r.pass && r.outcome === "Fail" && "text-danger")}>{r.summary}</span> },
            { key: "votes", header: "AI reviews", align: "right", render: (r) => runPanel(r.votes, r.critical).points.length },
            { key: "out", header: "Outcome", nowrap: true, render: (r) => <DecisionPill label={r.outcome} /> },
          ]} />
      </Card>
      </>)}

      <Drawer open={!!open} onClose={() => setOpen(null)} width={640} title={open?.title ?? ""} subtitle={open && <span className="inline-flex items-center gap-2"><Mono>{open.id}</Mono><Badge>{open.trapType}</Badge>{SEV[open.severity]}</span>}>
        {open && (
          <div className="space-y-5 text-[13px]">
            <section><h3 className="mb-1 text-[13px] text-text-3">Case given to the agent</h3><p className="text-text">{open.prompt}</p><p className="mt-1 text-[12px] text-text-3">The answer key was not included.</p></section>
            <CaseReplay row={open} />
            <section><h3 className="mb-1 text-[13px] text-text-3">Agent's answer</h3><p className="rounded-md border border-border bg-bg-subtle p-3 text-text">{open.answerText}</p></section>
            <section>
              <h3 className="mb-1 text-[13px] text-text-3">Checked by code</h3>
              <KeyValue items={[
                ...(open.key ? [{ k: "Answer key (computed)", v: open.key }] : []),
                ...(open.answer ? [{ k: "Agent", v: open.answer }] : []),
                { k: "Result", v: <span className="inline-flex items-center gap-2"><DecisionPill label={open.outcome} />{open.failSeverity && <StatusPill tone={open.failSeverity === "critical" ? "danger" : "warning"}>{SEV[open.failSeverity]}</StatusPill>}</span> },
                { k: "Finding", v: open.summary },
                ...(open.diagnosis.length ? [{ k: "Diagnosis", v: open.diagnosis.join(", "), mono: true }] : []),
              ]} />
            </section>
            <section>
              <h3 className="mb-2 text-[13px] text-text-3">AI reviewers judge the reasoning only{open.critical ? " (critical case: needs three agreeing reviews)" : ""}</h3>
              <PanelChart votes={open.votes} critical={open.critical} />
              <ol className="mt-3 divide-y divide-border rounded-md border border-border">
                {open.votes.map((v, i) => (
                  <li key={i} className="flex gap-3 px-3 py-2">
                    <span className="w-5 text-text-3 tnum">{i + 1}</span>
                    <span className="w-16 shrink-0">{v.family}</span>
                    <StatusPill tone={v.verdict === "pass" ? "success" : "danger"}>{v.verdict === "pass" ? "Pass" : "Fail"}</StatusPill>
                    <span className="min-w-0 flex-1 text-text-2">{v.reason}</span>
                    <Mono>{v.clause}</Mono>
                  </li>
                ))}
              </ol>
              {open.outcome === "Nominated review" && <div className="mt-3"><Callout tone="warning" title="Sent to nominated review">9 votes without settling. A reviewer {workspace.name} nominated decides; see Human review.</Callout></div>}
            </section>
          </div>
        )}
      </Drawer>

      <Modal open={sendOpen} onClose={() => setSendOpen(false)} title="Send to nominated approver"
        footer={<><Button onClick={() => setSendOpen(false)}>Cancel</Button><Button variant="primary" icon={Send} onClick={() => { setSendOpen(false); toast({ tone: "success", title: `Sent to ${approver}`, body: "Score, the fixes to make and the audit record link" }); }}>Send</Button></>}>
        <p className="mb-3 text-[13px]">The approver receives the score, the fixes to make and a link to audit record <Mono>{sc.runMeta.evidencePack}</Mono>.</p>
        <label className="text-[13px] text-text-3">Approver
          <select value={approver} onChange={(e) => setApprover(e.target.value)} className="mt-1 block h-9 w-full rounded-md border border-border-strong bg-bg px-2 text-[14px] text-text">
            {sc.reviewers.filter((r) => !r.role.includes("read-only")).map((r) => <option key={r.name} value={r.name}>{r.name} · {r.team}</option>)}
          </select>
        </label>
      </Modal>
    </div>
  );
}
