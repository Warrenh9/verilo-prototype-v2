import { useNavigate } from "react-router-dom";
import { ArrowRight, CalendarClock, CheckCircle2, ListChecks, Radar, UserCheck, type LucideIcon } from "lucide-react";
import { Button, Card, PageHeader } from "../components/ui";
import { ConditionTrack } from "../components/governance";
import { useApp } from "../context/AppContext";
import { stageOf } from "../data/governance";
import { cn } from "../lib/cn";

interface Item { id: string; icon: LucideIcon; tone: "danger" | "warning" | "info"; kind: string; title: string; sub: string; extra?: React.ReactNode; action: string; to: string; results?: string }

/** Everything that needs a person, in one list, each with one clear next step. */
export function useTodo(): Item[] {
  const { scenario: sc, decisions, agents } = useApp();
  const primary = agents.find((a) => a.id === sc.primaryAgentId)?.name ?? "";
  const settled = (id: string) => decisions.some((x) => x.changeId === id && (x.status === "Active" || x.kind === "Qualification decision"));
  const changes: Item[] = sc.detected.filter((d) => d.status === "Action needed" && !settled(d.id)).map((d) => ({
    id: d.id, icon: Radar, tone: d.risk === "High" ? "danger" : "warning", kind: "Change found", title: d.what, sub: `${d.agent} · ${d.next}`,
    action: "Test the change", to: d.agent.startsWith(primary) ? "/qualify/connect" : "/test", results: "/detect" }));
  const conds: Item[] = decisions.filter((d) => d.kind === "Condition" && d.status === "Open").map((d) => ({
    id: d.id, icon: ListChecks, tone: "warning", kind: "Condition", title: d.title === "Condition on approval" ? d.detail : d.title,
    sub: `${d.agent} · owner ${d.owner}${d.due ? ` · due ${d.due}` : ""}`, extra: <ConditionTrack stage={stageOf(d)!} />,
    action: stageOf(d) === 0 ? "See what to change" : "Re-test the change", to: `/decisions?open=${d.id}`, results: "/runs" }));
  const reviews: Item[] = sc.reviews.length ? [{
    id: "reviews", icon: UserCheck, tone: sc.reviews.some((r) => r.severity === "critical") ? "danger" : "info", kind: "Human review",
    title: `${sc.reviews.length} case${sc.reviews.length > 1 ? "s" : ""} waiting for a reviewer`,
    sub: `${sc.reviews.filter((r) => r.severity === "critical").length} critical · the reviewer AIs couldn't settle these`, action: "Open the review queue", to: "/reviews" }] : [];
  const risks: Item[] = decisions.filter((d) => d.kind === "Risk acceptance" && d.status === "Active").map((d) => ({
    id: d.id, icon: CalendarClock, tone: "info", kind: "Risk accepted", title: d.title, sub: `${d.agent} · expires ${d.due ?? "—"} · owner ${d.owner}`,
    action: "Review before it expires", to: `/decisions?open=${d.id}` }));
  return [...changes, ...conds, ...reviews, ...risks];
}
export const useTodoCount = () => useTodo().length;

export function TodoPage() {
  const nav = useNavigate();
  const { workspace } = useApp();
  const items = useTodo();
  return (
    <>
      <PageHeader title="To do" description={`Everything at ${workspace.name} that needs a person: changes to test, conditions to finish, cases to review and accepted risks coming up for renewal.`} />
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
                  {x.results && <Button size="sm" variant="ghost" onClick={() => nav(x.results!)}>{x.kind === "Change found" ? "Details" : "See the results"}</Button>}
                  <Button size="sm" variant="primary" iconRight={ArrowRight} onClick={() => nav(x.to)}>{x.action}</Button>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <p className="mt-3 text-[12px] text-text-3">Items leave this list on their own: a change once it's tested and decided, a condition once its re-test passes, a review once it's settled. The full history is under Evidence.</p>
    </>
  );
}
