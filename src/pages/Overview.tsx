import { useNavigate } from "react-router-dom";
import { ArrowRight, Bot, Check, CalendarClock, FlaskConical, KeyRound, Play, Radar, UserCheck } from "lucide-react";
import { Button, Callout, Card, DataTable, PageHeader, StatTile, StatusPill, Timeline } from "../components/ui";
import { DecisionPill } from "../components/domain";
import { RUN_CASES, type Run } from "../data/runs";
import { useApp } from "../context/AppContext";
import { useRuns } from "../hooks/useRuns";
import { noYear, sd } from "../lib/demoClock";

export function OverviewPage() {
  const nav = useNavigate();
  const { persona, workspace, scenario: sc, agents } = useApp();
  const runs = useRuns();
  const live = agents.filter((a) => !a.sandbox);
  const pending = live.filter((a) => a.lastDecision === "Change pending").length;
  const runDay = Date.parse(sd("2026-11-12"));
  const last30 = runs.filter((r) => { const t = Date.parse(r.iso); return t <= runDay && runDay - t <= 30 * 86_400_000; }).length;
  const critical = sc.reviews.filter((r) => r.severity === "critical").length;
  const actionNeeded = sc.detected.filter((d) => d.status === "Action needed").length;
  const canRun = persona.can.runQualification && workspace.id !== "cobaltline";
  const idFor = (name: string) => agents.find((a) => a.name === name)?.id ?? sc.primaryAgentId;

  return (
    <>
      <PageHeader title="Home" eyebrow={sc.useCase} description={`Independent assurance for the AI agents ${workspace.name} relies on.`} />
      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile label="Agents under assurance" value={live.length} icon={Bot} hint={pending ? `${pending} change pending` : "All up to date"} onClick={() => nav("/register")} cta="See agents" />
        <StatTile label="Runs in the last 30 days" value={last30} icon={FlaskConical} hint="Scheduled and change-triggered" onClick={() => nav("/runs")} cta="See test results" />
        <StatTile label="Open human reviews" value={sc.reviews.length} icon={UserCheck} tone={critical ? "warning" : undefined} hint={critical ? `${critical} critical` : "None critical"} onClick={() => nav("/reviews")} cta="Open review queue" />
        {sc.change.forced
          ? <StatTile label="Next forced change" value={sc.change.forced.date} icon={CalendarClock} hint={sc.change.forced.label} onClick={() => nav("/todo")} cta="Open To do" />
          : <StatTile label="Decision due" value={sc.change.decideBy} icon={CalendarClock} hint={sc.change.headline} onClick={() => nav("/todo")} cta="Open To do" />}
      </div>

      <Card className="mb-6" title="Set up in three steps" actions={<span className="text-[12px] text-text-3">How every new client starts</span>}>
        <ol className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {[
            { n: 1, t: "Connect an agent", b: "Plug-in, agent platform or an HTTPS endpoint. Live actions are blocked during tests.", to: "/integrations", done: live.length > 0 },
            { n: 2, t: "Pick a rulebook template", b: "Pre-filled for your use case. Verilo drafts it from your policies; your policy owner signs it.", to: "/rule-cards", done: true },
            { n: 3, t: "Run your first test", b: "Sample cases or your own past cases. Results in minutes, sealed in the audit log.", to: "/qualify/connect", done: last30 > 0 },
          ].map((x) => (
            <li key={x.n}><button onClick={() => nav(x.to)} className="flex h-full w-full gap-3 rounded-lg border border-border p-3 text-left hover:bg-bg-subtle">
              <span className={x.done ? "flex size-6 shrink-0 items-center justify-center rounded-full bg-success-bg text-success" : "flex size-6 shrink-0 items-center justify-center rounded-full bg-bg-muted text-[12px] font-medium text-text-2"}>{x.done ? <Check className="size-3.5" aria-hidden /> : x.n}</span>
              <span><span className="block text-[14px] font-medium text-text">{x.t}</span><span className="block text-[12px] text-text-3">{x.b}</span></span>
            </button></li>
          ))}
        </ol>
      </Card>

      <div className="mb-6">
        <Callout tone="warning" title={sc.change.headline}
          action={<div className="flex flex-wrap gap-2">
            <Button icon={Radar} onClick={() => nav("/detect")}>How it was found</Button>
            <Button variant="primary" icon={Play} onClick={() => nav("/qualify/connect")} disabled={!canRun} disabledReason="Your role can view results but not start a test">Start a test</Button>
          </div>}>
          {sc.change.summary}
        </Callout>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_300px]">
        <Card title="Recent tests" padded={false} actions={<Button variant="ghost" size="sm" iconRight={ArrowRight} onClick={() => nav("/runs")}>All test results</Button>}>
          <DataTable<Run> rows={runs.slice(0, 6)} rowKey={(r) => r.id} onRowClick={(r) => nav(`/agents/${idFor(r.agent)}?tab=runs`)}
            columns={[
              { key: "agent", header: "Agent", render: (r) => <span className="font-medium text-text">{r.agent}</span> },
              { key: "type", header: "Run", nowrap: true, render: (r) => <span>{r.type} <span className="text-text-3 tnum">· {RUN_CASES[r.type].toLocaleString()}</span></span> },
              { key: "trigger", header: "Trigger", nowrap: true, render: (r) => r.trigger },
              { key: "date", header: "Started", nowrap: true, render: (r) => noYear(r.started) },
              { key: "decision", header: "Decision", nowrap: true, render: (r) => r.decision && <DecisionPill label={r.decision} /> },
              { key: "score", header: "Score", align: "right", render: (r) => r.score ?? "—" },
            ]} />
        </Card>
        <div className="space-y-6">
          <Card title="Watching for changes" actions={<Button variant="ghost" size="sm" iconRight={ArrowRight} onClick={() => nav("/todo")}>To do</Button>}>
            <div className="text-[13px]">
              Watching <b className="tnum">{sc.detectSources.length}</b> sources for model, vendor, rule, instruction, knowledge and memory changes.
              {actionNeeded > 0 ? <div className="mt-2"><StatusPill tone="warning">{actionNeeded} need{actionNeeded === 1 ? "s" : ""} a decision</StatusPill></div> : <div className="mt-2 text-text-3">Nothing needs you right now.</div>}
            </div>
          </Card>
          <Card title="Upcoming changes">
            <Timeline items={sc.upcoming.map((u) => ({
              title: u.title, meta: u.date, body: u.agent,
              tone: u.kind === "forced" ? "danger" : u.kind === "deadline" ? "warning" : "default",
            }))} />
          </Card>
          <Card highlight>
            <div className="flex gap-3">
              <KeyRound className="mt-0.5 size-5 shrink-0 text-brand-ink" aria-hidden />
              <div className="text-[13px]">
                <div className="mb-1 text-[14px] font-semibold text-text">The answer key never reaches the agent</div>
                Code checks every number and rule. Reviewer agents on different model families judge only how the agent reasoned, never what the right answer is.
                Cases they can't settle go to reviewers you nominate.
              </div>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
