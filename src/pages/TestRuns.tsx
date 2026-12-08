import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { CalendarClock, Play, Plus, Zap } from "lucide-react";
import { Button, Callout, Card, DataTable, Modal, Mono, PageHeader, ProgressBar, StatusPill, Switch, Tabs, useToast } from "../components/ui";
import { DecisionPill } from "../components/domain";
import { RUN_CASES, type Run, type RunType } from "../data/runs";
import { suites } from "../data/suite";
import { useQualify } from "../context/QualifyContext";
import { securityFor, secTotals } from "../data/security";
import { useApp } from "../context/AppContext";
import { useRuns } from "../hooks/useRuns";
import type { Schedule } from "../scenarios/types";
import { cn } from "../lib/cn";

type Tab = "now" | "schedules" | "history";
const selectCls = "mt-1 block h-9 w-full rounded-md border border-border-strong bg-bg px-2 text-[14px] text-text";
const today = () => new Date().toLocaleDateString("en-US", { timeZone: "America/New_York", day: "numeric", month: "short", year: "numeric" });

export function TestRunsPage() {
  const nav = useNavigate();
  const q = useQualify();
  const toast = useToast();
  const { persona, agents, scenario: sc, schedules, setSchedules, addManualRun, region } = useApp();
  const runs = useRuns();
  const results = useLocation().pathname === "/runs";
  const [tab, setTab] = useState<Tab>(results ? "history" : "now");
  const live = agents.filter((a) => !a.sandbox);
  const [agentId, setAgentId] = useState(sc.primaryAgentId);
  const [suiteId, setSuiteId] = useState<string>("smoke");
  const [compare, setCompare] = useState(true);
  const [progress, setProgress] = useState<number | null>(null);
  const [last, setLast] = useState<Run | null>(null);
  const [adding, setAdding] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearInterval(timer.current), []);

  const agent = agents.find((a) => a.id === agentId) ?? live[0];
  const suite = suites.find((s) => s.id === suiteId)!;
  const hasChange = agent.id === sc.primaryAgentId;
  const toFlow = suite.id === "full" && hasChange && compare;
  const canRun = persona.can.runQualification;

  const start = () => {
    if (toFlow) { q.setAgentId(agent.id); nav("/qualify/connect"); return; }
    setLast(null); setProgress(0);
    const t0 = performance.now(), ms = 2500 + suite.cases * 4;
    timer.current = window.setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / ms);
      setProgress(p);
      if (p >= 1) {
        window.clearInterval(timer.current);
        const score = Math.max(70, (agent.lastScore ?? 92) + (suite.cases < 100 ? 1 : 0));
        const run: Run = {
          id: `run_manual_${Date.now().toString(36)}`, agent: agent.name, type: suite.name as RunType, trigger: "Manual", started: today(), iso: new Date().toISOString().slice(0, 10),
          status: "Complete", decision: score >= 85 ? "Approved" : "Approved with conditions", score, versions: compare && hasChange ? `${sc.change.current.label} → ${sc.change.candidate.label}` : agent.versions.find((v) => v.status === "Live" || v.status === "Retiring")?.label ?? agent.pinnedVersion,
        };
        addManualRun(run); setLast(run); setProgress(null);
        toast({ tone: "success", title: "Test complete", body: `${agent.name} · ${suite.name} · score ${score}` });
      }
    }, 100);
  };

  return (
    <>
      {results
        ? <PageHeader title="Test results" description="Every test that has run, by schedule, on a detected change or by hand. Click one to see its results. Every run is also in the audit log." />
        : <><PageHeader title="Test an agent" description="Run a test now, or set when Verilo runs them on its own: on a schedule and whenever a change is detected." />
          <Tabs className="mb-6" value={tab} onChange={setTab} tabs={[{ key: "now", label: "Run a test now" }, { key: "schedules", label: "Schedules", count: schedules.filter((s) => s.on).length }]} /></>}

      {tab === "now" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
          <Card title="Choose what to test">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="text-[13px] text-text-3">Agent
                <select value={agent.id} onChange={(e) => setAgentId(e.target.value)} className={selectCls} disabled={progress !== null}>
                  {agents.map((a) => <option key={a.id} value={a.id}>{a.name}{a.sandbox ? " (sandbox)" : ""}</option>)}
                </select>
              </label>
              <div className="text-[13px] text-text-3">Versions
                <div className="mt-1 flex h-9 items-center">
                  {hasChange
                    ? <Switch checked={compare} onChange={setCompare} label={<span className="text-text">Compare {sc.change.current.label} with {sc.change.candidate.label}</span>} />
                    : <span className="text-text">Live version only <Mono className="text-text-3">{agent.pinnedVersion}</Mono></span>}
                </div>
              </div>
            </div>
            <div className="mt-4 text-[13px] text-text-3">Test suite</div>
            <div role="radiogroup" aria-label="Suite" className="mt-1 grid grid-cols-1 gap-3 md:grid-cols-2">
              {suites.map((s) => {
                const on = s.id === suiteId;
                return (
                  <button key={s.id} role="radio" aria-checked={on} disabled={progress !== null} onClick={() => setSuiteId(s.id)}
                    className={cn("rounded-lg border p-4 text-left", on ? "border-ink ring-1 ring-ink" : "border-border hover:bg-bg-muted")}>
                    <div className="flex items-center justify-between"><span className="font-medium text-text">{s.name}</span><span className="font-display text-[18px] font-semibold text-text tnum">{s.cases.toLocaleString()}</span></div>
                    <div className="mt-1 text-[13px] text-text-3">{s.use}</div>
                    <div className="mt-1 text-[12px] text-text-3">{s.duration}</div>
                  </button>
                );
              })}
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button variant="primary" size="lg" icon={Play} onClick={start} loading={progress !== null} disabled={!canRun} disabledReason="Your role can view results but not start a run">
                {toFlow ? "Open the full test" : `Run ${suite.name.toLowerCase()} now`}
              </Button>
              <span className="text-[13px] text-text-3">{toFlow ? "Takes you through rules, run and decision, step by step." : "Fresh cases against the signed rulebooks mapped to this agent."}</span>
            </div>
            {progress !== null && <div className="mt-4"><ProgressBar value={progress * 100} label="Test progress" /><div className="mt-1 text-[12px] text-text-3 tnum">{Math.round(progress * suite.cases)} of {suite.cases} cases checked</div></div>}
            {last && (
              <div className="anim-fade mt-4"><Callout tone="success" title={`Done: ${last.agent} scored ${last.score}`} action={<Button size="sm" onClick={() => nav("/runs")}>See in Test results</Button>}>
                {last.type} on {last.versions}. <DecisionPill label={last.decision!} /> Recorded in the audit log as <Mono>{last.id}</Mono>.
              </Callout></div>
            )}
          </Card>
          <div className="space-y-6">
            <Card title="Which test when?">
              <ul className="space-y-2 text-[13px]">
                <li><b>Smoke test (50)</b>: a quick check after any change. Verilo runs one on its own within an hour of detecting a change.</li>
                <li><b>Weekly health check (100)</b>: catches slow drift.</li>
                <li><b>Monthly refresh (300)</b>: brand-new cases so the agent can't learn the test.</li>
                <li><b>Full test (1,000)</b>: needed before you accept a model, vendor, instruction or rule change.</li>
              </ul>
            </Card>
            <Card title="Coming up" actions={<Button variant="ghost" size="sm" onClick={() => setTab("schedules")}>Schedules</Button>}>
              <ul className="space-y-2 text-[13px]">{sc.upcoming.filter((u) => u.kind === "schedule").map((u) => <li key={u.date + u.agent} className="flex justify-between gap-2"><span>{u.title} · {u.agent}</span><span className="text-text-3">{u.date}</span></li>)}</ul>
            </Card>
          </div>
        </div>
      )}

      {tab === "schedules" && (
        <Card title="Schedules and automatic triggers" padded={false} actions={<Button size="sm" icon={Plus} onClick={() => setAdding(true)} disabled={!canRun} disabledReason="Your role can't change schedules">Add schedule</Button>}>
          <DataTable<Schedule> rows={schedules} rowKey={(s) => s.id}
            columns={[
              { key: "on", header: "On", render: (s) => <Switch checked={s.on} onChange={(v) => setSchedules(schedules.map((x) => (x.id === s.id ? { ...x, on: v } : x)))} disabled={!canRun} label={<span className="sr-only">Enable {s.suite}</span>} /> },
              { key: "agent", header: "Agent", render: (s) => <span className="text-text">{s.agent}</span> },
              { key: "suite", header: "Test", render: (s) => s.suite },
              { key: "trigger", header: "Runs", nowrap: true, render: (s) => <StatusPill tone={s.trigger === "On change" ? "info" : "neutral"} icon={s.trigger === "On change" ? Zap : CalendarClock}>{s.trigger}</StatusPill> },
              { key: "when", header: "When", render: (s) => s.when },
            ]} />
          <p className="px-4 py-3 text-[12px] text-text-3">"On change" tests start by themselves when Detect finds a change. Scheduled times are {region.timeZoneLabel}.</p>
        </Card>
      )}

      {tab === "history" && (
        <Card padded={false}>
          <DataTable<Run> rows={runs} rowKey={(r) => r.id} pageSize={10} onRowClick={(r) => r.id === sc.qualificationRun.id ? nav("/qualify/decision") : nav(`/agents/${agents.find((a) => a.name === r.agent)?.id ?? sc.primaryAgentId}?tab=runs`)}
            filters={[
              { key: "type", label: "Type", options: Object.keys(RUN_CASES), get: (r) => r.type },
              { key: "trigger", label: "Trigger", options: ["Model change", "Vendor release", "Prompt change", "Rule change", "Schedule", "Manual"], get: (r) => r.trigger },
            ]}
            columns={[
              { key: "id", header: "Run", nowrap: true, render: (r) => <Mono>{r.id}</Mono> },
              { key: "agent", header: "Agent", sortValue: (r) => r.agent, render: (r) => <span className="text-text">{r.agent}</span> },
              { key: "type", header: "Type", nowrap: true, render: (r) => <span>{r.type} <span className="text-text-3 tnum">· {RUN_CASES[r.type].toLocaleString()}</span></span> },
              { key: "trigger", header: "Trigger", nowrap: true, render: (r) => r.trigger },
              { key: "date", header: "Started", nowrap: true, sortValue: (r) => r.iso, render: (r) => r.started },
              { key: "decision", header: "Decision", nowrap: true, render: (r) => r.decision && <DecisionPill label={r.decision} /> },
              { key: "score", header: "Score", align: "right", sortValue: (r) => r.score ?? 0, render: (r) => r.score ?? "—" },
              { key: "sec", header: "Security tests", nowrap: true, render: (r) => {
                const a = agents.find((x) => x.name === r.agent);
                if (!a || a.id !== sc.primaryAgentId || r.status !== "Complete" || r.type === "Smoke test") return <span className="text-text-3">—</span>;
                const sec = securityFor(sc.id); const t = secTotals(sec);
                return <button onClick={(e) => { e.stopPropagation(); nav(`/agents/${a.id}?tab=security`); }} className={sec.failures.length ? "font-medium text-danger hover:underline" : "text-success hover:underline"}>{t.resisted} of {t.tested}{sec.failures.length ? ` · ${sec.failures.length} to fix` : ""}</button>;
              } },
            ]} initialSort={{ key: "date", dir: "desc" }} />
        </Card>
      )}

      <AddSchedule open={adding} onClose={() => setAdding(false)} agents={["All agents", ...live.map((a) => a.name)]}
        onAdd={(s) => { setSchedules([...schedules, s]); toast({ tone: "success", title: "Schedule added", body: `${s.suite} · ${s.when}` }); }} />
    </>
  );
}

function AddSchedule({ open, onClose, agents, onAdd }: { open: boolean; onClose: () => void; agents: string[]; onAdd: (s: Schedule) => void }) {
  const [agent, setAgent] = useState(agents[0]);
  const [suite, setSuite] = useState("Weekly health check · 100");
  const [when, setWhen] = useState("Every Wednesday 02:00");
  return (
    <Modal open={open} onClose={onClose} title="Add a schedule"
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => { onAdd({ id: `s_${Date.now()}`, agent, suite, when, trigger: when.startsWith("When") ? "On change" : "Schedule", on: true }); onClose(); }}>Add</Button></>}>
      <div className="space-y-3">
        <label className="block text-[13px] text-text-3">Agent<select className={selectCls} value={agent} onChange={(e) => setAgent(e.target.value)}>{agents.map((a) => <option key={a}>{a}</option>)}</select></label>
        <label className="block text-[13px] text-text-3">Test<select className={selectCls} value={suite} onChange={(e) => setSuite(e.target.value)}>
          {["Smoke test · 50", "Weekly health check · 100", "Monthly refresh · 300", "Full test · 1,000"].map((s) => <option key={s}>{s}</option>)}</select></label>
        <label className="block text-[13px] text-text-3">When<select className={selectCls} value={when} onChange={(e) => setWhen(e.target.value)}>
          {["Every night 02:00", "Every Wednesday 02:00", "1st of the month", "When a model or vendor change is detected", "When instructions, knowledge or memory change"].map((s) => <option key={s}>{s}</option>)}</select></label>
      </div>
    </Modal>
  );
}
