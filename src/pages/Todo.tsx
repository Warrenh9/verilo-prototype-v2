import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowRight, CheckCircle2, Radar, UserCheck, Wrench, type LucideIcon } from "lucide-react";
import { Button, Card, PageHeader } from "../components/ui";
import { ConditionTrack } from "../components/governance";
import { useApp } from "../context/AppContext";
import { stageOf } from "../data/governance";
import { FixDrawer, ScoreDelta, fixGain, fixTitle } from "../components/improve";
import { cn } from "../lib/cn";

interface Item { open?: string; id: string; icon: LucideIcon; tone: "danger" | "warning" | "info"; kind: string; title: string; sub: string; extra?: React.ReactNode; action: string; to: string; results?: string }

/** Everything that needs a person, in one list, each with one clear next step. */
export function useTodo(): Item[] {
  const { scenario: sc, decisions, agents } = useApp();
  const primary = agents.find((a) => a.id === sc.primaryAgentId)?.name ?? "";
  const settled = (id: string) => decisions.some((x) => x.changeId === id && (x.status === "Active" || x.kind === "Qualification decision"));
  const changes: Item[] = sc.detected.filter((d) => d.status === "Action needed" && !settled(d.id)).map((d) => ({
    id: d.id, icon: Radar, tone: d.risk === "High" ? "danger" : "warning", kind: "Change found", title: d.what, sub: `${d.agent} · ${d.next}`,
    action: "Test the change", to: d.agent.startsWith(primary) ? "/qualify/connect" : "/test", results: "/detect" }));
  const fixes: Item[] = decisions.filter((d) => d.kind === "Condition" && d.status === "Open").map((d) => ({
    id: d.id, open: d.id, icon: Wrench, tone: d.area === "security" ? "danger" : "warning", kind: d.area === "security" ? "Security fix" : d.area === "access" ? "Access to tighten" : "Fix to make", title: fixTitle(d),
    sub: `${d.agent} · who makes the change: ${d.owner}`, extra: <div className="flex flex-wrap items-center gap-3"><ConditionTrack stage={stageOf(d)!} />{!d.area && <><span className="text-[12px] text-text-3">Score</span><ScoreDelta before={d.scoreBefore ?? 84} expected={fixGain(d)} className="text-[13px]" /></>}</div>,
    action: stageOf(d) === 0 ? "See the fix" : "See the re-test", to: "" }));
  const reviews: Item[] = sc.reviews.length ? [{
    id: "reviews", icon: UserCheck, tone: sc.reviews.some((r) => r.severity === "critical") ? "danger" : "info", kind: "Human review",
    title: `${sc.reviews.length} case${sc.reviews.length > 1 ? "s" : ""} waiting for a reviewer`,
    sub: `${sc.reviews.filter((r) => r.severity === "critical").length} critical · the reviewer AIs couldn't settle these`, action: "Open the review queue", to: "/reviews" }] : [];
  return [...fixes, ...changes, ...reviews];
}
export const useTodoCount = () => useTodo().length;

export function TodoPage() {
  const nav = useNavigate();
  const { workspace, decisions } = useApp();
  const items = useTodo();
  const [params] = useSearchParams();
  const [openId, setOpenId] = useState<string | null>(params.get("open"));
  const fixed = decisions.filter((d) => d.kind === "Condition" && d.status === "Met");
  const cur = decisions.find((d) => d.id === openId) ?? null;
  return (
    <>
      <PageHeader title="To do" description={`Everything at ${workspace.name} that needs a person: fixes that raise a score, changes to test and cases to review. Verilo suggests each fix from the test results; your team makes the change and Verilo re-tests it on its own.`} />
      {items.length === 0 ? (
        <Card><div className="flex items-center gap-3 text-[14px] text-text"><CheckCircle2 className="size-5 text-success" aria-hidden />Nothing needs you right now. Verilo keeps watching and testing on schedule.</div></Card>
      ) : (
        <Card padded={false}>
          <ul>
            {items.map((x) => (
              <li key={x.id} className="flex flex-wrap items-start gap-4 border-b border-border px-4 py-4 last:border-b-0">
                <span className={cn("mt-0.5 rounded-md p-1.5", x.tone === "danger" ? "bg-danger-bg text-danger" : x.tone === "warning" ? "bg-warning-bg text-warning" : "bg-bg-muted text-text-2")}><x.icon className="size-4" aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] text-text-3">{x.kind}</div>
                  <div className="font-medium text-text">{x.title}</div>
                  <div className="mt-0.5 text-[13px] text-text-3">{x.sub}</div>
                  {x.extra && <div className="mt-2">{x.extra}</div>}
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {x.results && <Button size="sm" variant="ghost" onClick={() => nav(x.results!)}>{x.kind === "Change found" ? "Details" : "Test results"}</Button>}
                  <Button size="sm" variant="primary" iconRight={ArrowRight} onClick={() => (x.open ? setOpenId(x.open) : nav(x.to))}>{x.action}</Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {fixed.length > 0 && (
        <Card title="Fixed recently" className="mt-6" padded={false}>
          <ul>
            {fixed.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-4 border-b border-border px-4 py-3 last:border-b-0">
                <CheckCircle2 className="size-5 shrink-0 text-success" aria-hidden />
                <div className="min-w-0 flex-1"><div className="font-medium text-text">{fixTitle(d)}</div><div className="text-[12px] text-text-3">{d.agent} · re-tested after the change</div></div>
                {d.area ? <span className="text-[13px] text-success">{d.area === "security" ? "Attack now blocked" : "Access tightened"}</span> : <ScoreDelta before={d.scoreBefore ?? 84} after={d.scoreAfter} className="text-[14px]" />}
                <Button size="sm" variant="ghost" onClick={() => setOpenId(d.id)}>Details</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <p className="mt-3 text-[12px] text-text-3">Items leave this list on their own: a fix once its re-test passes, a change once it's tested, a review once it's settled. The full history is in Test results and the audit log.</p>
      <FixDrawer d={cur} onClose={() => setOpenId(null)} />
    </>
  );
}
