import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CircleCheck, CircleX, FileCheck2, FileDown, Send } from "lucide-react";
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
import { enforcementFor, fairnessFor, fixFor } from "../data/governance";
import { RecordDecision } from "./RecordDecision";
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
  const { scenario: sc, agents, workspace, appetite, register, presenter } = useApp();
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
            <StatusPill tone={reject ? "danger" : result.decision === "Approve" ? "success" : insufficient ? "info" : "warning"} className="h-7 px-3 text-[13px]">{decisionWord[result.decision]}</StatusPill>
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

      {result.decision === "Approve with conditions" && result.conditions.map((c) => (
        <Callout key={c} tone="warning" title="Condition">
          {c} {sc.conditionNote && <span className="text-text-3">({sc.conditionNote})</span>}
          <div className="mt-2 text-[13px]"><b>How it's put in place:</b> {enforcementFor(sc).how}</div>
          <div className="mt-1 text-[13px]"><b>When it's met:</b> {enforcementFor(sc).ends}</div>
        </Callout>
      ))}

      {findings.some((x) => fixFor(sc.id, x.trap)) && (
        <Card title="How to fix it" actions={<span className="text-[12px] text-text-3">Changes within your control</span>}>
          <p className="mb-3 text-[13px] text-text-3">For each finding, Verilo looks at what the failing cases have in common and points to the setting that caused it: the agent's instructions, its knowledge, a tool or platform setting, or a routing rule. You make the change; Verilo re-tests it.</p>
          <div className="space-y-3">{findings.map((x) => <FixSuggestion key={x.trap} trap={x.trap} finding={x.finding} />)}</div>
        </Card>
      )}

      {fairness.flips > 0 && <FairnessCard compact />}

      <RecordDecision result={result} current={v.current.label} candidate={v.candidate.label} agentName={agent.name} />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-bg px-4 py-3">
        <div className="text-[13px] text-text-2">{full ? "Showing everything behind the recommendation." : "The score breakdown, every check, the old-versus-new comparison, fairness and each test case."}</div>
        <Button onClick={() => setFull(!full)}>{full ? "Hide the full detail" : "See the full detail"}</Button>
      </div>

      {full && (<>
      <div className="flex flex-wrap gap-2">
        <Button icon={Send} onClick={() => setSendOpen(true)}>Send to nominated approver</Button>
        <GovExportButton />
      </div>
      <Card title="What went wrong" actions={<span className="text-[12px] text-text-3">From the {rows.length} sample cases below · amounts checked by code</span>}>
        {findings.length === 0 ? <p className="text-[13px] text-text-3">No failures in the sample cases.</p> : <table className="w-full text-[13px]">
          <thead className="text-left text-text-3"><tr><th className="pb-2 font-medium">Finding</th><th className="pb-2 font-medium">Policy clause</th><th className="pb-2 font-medium">Impact</th><th className="pb-2 font-medium">Severity</th></tr></thead>
          <tbody>
            {findings.map((x) => (
              <tr key={x.trap} className="border-t border-border align-top">
                <td className="py-2.5 pr-4 text-text">{x.finding}{x.count > 1 && <span className="text-text-3"> · {x.count} cases</span>}</td>
                <td className="py-2.5 pr-4 whitespace-nowrap"><Mono>{x.clause}</Mono></td>
                <td className="py-2.5 pr-4">{x.impact}</td>
                <td className="py-2.5"><StatusPill tone={x.severity === "critical" ? "danger" : x.severity === "high" ? "warning" : "neutral"}>{SEV[x.severity]}</StatusPill></td>
              </tr>
            ))}
          </tbody>
        </table>}
      </Card>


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
        footer={<><Button onClick={() => setSendOpen(false)}>Cancel</Button><Button variant="primary" icon={Send} onClick={() => { setSendOpen(false); toast({ tone: "success", title: `Sent to ${approver}`, body: "Decision, any condition and the audit record link" }); }}>Send</Button></>}>
        <p className="mb-3 text-[13px]">The approver receives the decision, the condition and a link to audit record <Mono>{sc.runMeta.evidencePack}</Mono>.</p>
        <label className="text-[13px] text-text-3">Approver
          <select value={approver} onChange={(e) => setApprover(e.target.value)} className="mt-1 block h-9 w-full rounded-md border border-border-strong bg-bg px-2 text-[14px] text-text">
            {sc.reviewers.filter((r) => !r.role.includes("read-only")).map((r) => <option key={r.name} value={r.name}>{r.name} · {r.team}</option>)}
          </select>
        </label>
      </Modal>
    </div>
  );
}
