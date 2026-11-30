import { useNavigate } from "react-router-dom";
import { ArrowRight, Bot, CalendarClock, FlaskConical, KeyRound, Play, Radar, UserCheck } from "lucide-react";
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
      <PageHeader title="Overview" eyebrow={sc.useCase} description={`Independent assurance for the AI agents ${workspace.name} relies on.`} />
      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile label="Agents under assurance" value={live.length} icon={Bot} hint={pending ? `${pending} change pending` : "All up to date"} onClick={() => nav("/agents")} cta="See agents" />
        <StatTile label="Runs in the last 30 days" value={last30} icon={FlaskConical} hint="Scheduled and change-triggered" onClick={() => nav("/runs")} cta="See test runs" />
        <StatTile label="Open human reviews" value={sc.reviews.length} icon={UserCheck} tone={critical ? "warning" : undefined} hint={critical ? `${critical} critical` : "None critical"} onClick={() => nav("/reviews")} cta="Open review queue" />
        {sc.change.forced
          ? <StatTile label="Next forced change" value={sc.change.forced.date} icon={CalendarClock} hint={sc.change.forced.label} onClick={() => nav("/detect")} cta="See detected changes" />
          : <StatTile label="Decision due" value={sc.change.decideBy} icon={CalendarClock} hint={sc.change.headline} onClick={() => nav("/detect")} cta="See detected changes" />}
      </div>

      <div className="mb-6">
        <Callout tone="warning" title={sc.change.headline}
          action={<div className="flex flex-wrap gap-2">
            <Button icon={Radar} onClick={() => nav("/detect")}>How it was found</Button>
            <Button variant="primary" icon={Play} onClick={() => nav("/qualify/connect")} disabled={!canRun} disabledReason="Your role can view results but not start a qualification">Start qualification</Button>
          </div>}>
          {sc.change.summary}
        </Callout>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_300px]">
        <Card title="Recent runs" padded={false} actions={<Button variant="ghost" size="sm" iconRight={ArrowRight} onClick={() => nav("/runs")}>All runs</Button>}>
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
          <Card title="Detect" actions={<Button variant="ghost" size="sm" iconRight={ArrowRight} onClick={() => nav("/detect")}>Open</Button>}>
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
