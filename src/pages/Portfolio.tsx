import { useNavigate } from "react-router-dom";
import { AlertTriangle, Bot, CalendarClock, FileWarning, Printer, Scale, ShieldCheck } from "lucide-react";
import { Button, Card, PageHeader, StatTile, StatusPill } from "../components/ui";
import { DecisionPill } from "../components/domain";
import { TierPill } from "../components/governance";
import { useApp } from "../context/AppContext";
import { fairnessFor, type Tier } from "../data/governance";
import type { Agent } from "../data/agents";
import { cn } from "../lib/cn";

type Appetite = "Within appetite" | "Within, with fixes to make" | "Outside appetite" | "Not yet known";
const appetiteOf = (a: Agent, accepted: boolean): Appetite =>
  a.lastDecision === "Rejected" ? (accepted ? "Within, with fixes to make" : "Outside appetite")
  : a.lastDecision === "Insufficient evidence" || a.lastDecision === "Scheduled" ? "Not yet known"
  : a.lastDecision === "Approved with conditions" || a.lastDecision === "Change pending" ? "Within, with fixes to make" : "Within appetite";
const appTone = (x: Appetite) => (x === "Within appetite" ? "success" : x === "Outside appetite" ? "danger" : x === "Not yet known" ? "info" : "warning");

function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return <span className="text-[12px] text-text-3">—</span>;
  const w = 88, h = 26, lo = Math.min(...values, 80), hi = Math.max(...values, 100);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - ((v - lo) / (hi - lo || 1)) * h}`).join(" ");
  const down = values[values.length - 1] < values[0];
  return (
    <svg width={w} height={h} role="img" aria-label={`Score trend ${values.join(", ")}`} className="overflow-visible">
      <polyline points={pts} fill="none" stroke="currentColor" strokeWidth={1.75} className={down ? "text-danger" : "text-brand-ink"} />
    </svg>
  );
}

/** One page for the board and its risk committee: every AI agent, how it's doing against the risk appetite, and what needs attention. */
export function PortfolioPage() {
  const nav = useNavigate();
  const { agents, register, decisions, scenario: sc, workspace, manualRuns, appetite, region } = useApp();
  const live = agents.filter((a) => !a.sandbox && register[a.id]);
  const runs = [...sc.runs, ...manualRuns];
  const accepted = (a: Agent) => decisions.some((d) => d.kind === "Risk acceptance" && d.status === "Active" && d.agent === a.name);
  const rows = live.map((a) => {
    const scores = runs.filter((r) => r.agent === a.name && r.score).sort((x, y) => x.iso.localeCompare(y.iso)).map((r) => r.score!);
    const open = decisions.filter((d) => d.agent === a.name && (d.status === "Open" || d.status === "Active")).length;
    return { a, reg: register[a.id], app: appetiteOf(a, accepted(a)), scores: a.lastScore && !scores.length ? [a.lastScore] : scores, open };
  }).sort((x, y) => x.reg.tier - y.reg.tier);
  const outside = rows.filter((r) => r.app === "Outside appetite").length;
  const tested30 = live.filter((a) => runs.some((r) => r.agent === a.name)).length;
  const conds = decisions.filter((d) => d.kind === "Condition" && d.status === "Open").length;
  const risks = decisions.filter((d) => d.kind === "Risk acceptance" && d.status === "Active");
  const waiting = sc.detected.filter((d) => d.status === "Action needed" && !decisions.some((x) => x.changeId === d.id)).length;
  const f = fairnessFor(sc);
  const byTier = ([1, 2, 3] as Tier[]).map((t) => ({ t, list: rows.filter((r) => r.reg.tier === t) }));
  const attention = [
    ...rows.filter((r) => r.app === "Outside appetite").map((r) => ({ tone: "danger" as const, text: `${r.a.name} failed its last test and is outside risk appetite. It stays on the current version until fixed.`, to: "/todo" })),
    ...(waiting ? [{ tone: "warning" as const, text: `${waiting} change${waiting > 1 ? "s" : ""} waiting for a decision. Next deadline: ${sc.change.decideBy}.`, to: "/detect" }] : []),
    ...risks.map((d) => ({ tone: "warning" as const, text: `Risk accepted on ${d.agent} until ${d.due}: ${d.title}.`, to: "/todo" })),
    ...(f.flips ? [{ tone: "warning" as const, text: `${f.flips} of ${f.pairs} fairness pairs changed outcome on the last ${sc.agents.find((a) => a.id === sc.primaryAgentId)?.name} test. Under fair lending review.`, to: "/register" }] : []),
  ];

  return (
    <>
      <PageHeader title="Board view" description={`Every AI agent ${workspace.name} relies on, in one view for the board and risk committee: is each one working within the risk appetite, and what needs a decision.`}
        actions={<Button icon={Printer} onClick={() => window.print()}>Print board pack</Button>} />

      <Card className="mb-6" highlight={!outside}>
        <div className="flex flex-wrap items-center gap-3">
          {outside ? <AlertTriangle className="size-5 text-danger" aria-hidden /> : <ShieldCheck className="size-5 text-success" aria-hidden />}
          <div className="text-[16px] font-semibold text-text">
            {outside ? `${outside} of ${rows.length} agents are outside risk appetite` : `All ${rows.length} agents are within risk appetite`}
            {conds ? `, ${conds} fix${conds > 1 ? "es" : ""} being made` : ""}.
          </div>
        </div>
        <p className="mt-1 text-[13px] text-text-3">Measured against the risk appetite signed off by {appetite.signedBy} on {appetite.signedAt}. Evidence mapped to {region.standards.slice(0, 2).map((s) => s.standard).join(" and ")}.</p>
      </Card>

      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile label="AI agents in use" value={rows.length} icon={Bot} hint={`${byTier[0].list.length} high risk (Tier 1)`} onClick={() => nav("/register")} cta="Open the AI register" />
        <StatTile label="Tested in the last 30 days" value={`${tested30} of ${rows.length}`} icon={CalendarClock} hint="Every agent is on a schedule" onClick={() => nav("/runs")} cta="See test history" />
        <StatTile label="Waiting for a decision" value={waiting} icon={FileWarning} tone={waiting ? "warning" : undefined} hint={waiting ? `Decide by ${sc.change.decideBy}` : "Nothing waiting"} onClick={() => nav("/detect")} cta="See the changes" />
        <StatTile label="Fairness pairs that changed outcome" value={`${f.flips} of ${f.pairs}`} icon={Scale} tone={f.flips ? "warning" : undefined} hint={f.flips ? "Under review" : "Like cases got like outcomes"} onClick={() => nav("/register")} cta="See fairness" />
      </div>

      <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card title="Portfolio" padded={false}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead className="bg-bg-subtle text-left text-text-3"><tr>
                <th className="h-10 px-4 font-medium">Agent</th><th className="px-3 font-medium">Risk tier</th><th className="px-3 font-medium">Last result</th>
                <th className="px-3 font-medium">Score trend</th><th className="px-3 font-medium">Risk appetite</th><th className="px-3 font-medium">Open items</th>
              </tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.a.id} onClick={() => nav(`/agents/${r.a.id}`)} className="cursor-pointer border-t border-border hover:bg-bg-subtle">
                    <td className="px-4 py-3"><div className="font-medium text-text">{r.a.name}</div><div className="text-[12px] text-text-3">{r.reg.executive}</div></td>
                    <td className="px-3"><TierPill tier={r.reg.tier} /></td>
                    <td className="px-3"><div className="flex items-center gap-2"><DecisionPill label={r.a.lastDecision} />{r.a.lastScore && <span className="tnum text-text-2">{r.a.lastScore}</span>}</div></td>
                    <td className="px-3"><Spark values={r.scores} /></td>
                    <td className="px-3"><StatusPill tone={appTone(r.app)}>{r.app}</StatusPill></td>
                    <td className="px-3 tnum">{r.open || <span className="text-text-3">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Needs the board's attention">
          {attention.length === 0 ? <p className="text-[13px] text-text-3">Nothing needs a decision from the board.</p> : (
            <ul className="space-y-2">
              {attention.map((x, i) => (
                <li key={i}>
                  <button onClick={() => nav(x.to)} className="flex w-full gap-2 rounded-lg border border-border p-3 text-left text-[13px] hover:bg-bg-subtle">
                    <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", x.tone === "danger" ? "bg-danger" : "bg-warning")} aria-hidden />
                    <span className="text-text-2">{x.text}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {byTier.map(({ t, list }) => (
          <Card key={t} title={<TierPill tier={t} />}>
            <div className="flex items-end gap-6">
              {(["Within appetite", "Within, with fixes to make", "Outside appetite", "Not yet known"] as Appetite[]).map((k) => {
                const n = list.filter((r) => r.app === k).length;
                return <div key={k}><div className={cn("font-display text-[26px] font-semibold tnum", n && k === "Outside appetite" ? "text-danger" : "text-text")}>{n}</div><div className="text-[11px] text-text-3">{k}</div></div>;
              })}
            </div>
          </Card>
        ))}
      </div>
      <p className="mt-3 text-[12px] text-text-3">A single change's full board report, with the evidence behind it, is on its results screen under "Download board report".</p>
    </>
  );
}
