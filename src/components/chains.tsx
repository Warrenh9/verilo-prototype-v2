import { useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, MessagesSquare, Network } from "lucide-react";
import { Button, Card, Drawer, StatusPill, useToast } from "./ui";
import { useApp } from "../context/AppContext";
import { CHAIN_METHODS, HANDOFF_KINDS, chainFor, chainTotals, memoryFor, type HandoffFailure } from "../data/chains";
import { sd } from "../lib/demoClock";
import { cn } from "../lib/cn";

const initials = (n: string) => n.replace(/\(.*\)/, "").split(" ").filter((w) => w && w !== "Agent").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
const LANE_COLORS = ["#0E7490", "#4F46E5", "#B45309"];

/** The chain of agents this agent works in, drawn left to right. */
export function ChainDiagram() {
  const { scenario: sc } = useApp();
  const c = chainFor(sc.id);
  return (
    <div className="flex flex-col items-stretch gap-2 md:flex-row md:items-center">
      {c.agents.map((a, i) => (
        <div key={a.name} className="contents">
          <div className={cn("min-w-0 flex-1 rounded-lg border p-3", a.self ? "border-ink ring-1 ring-ink" : "border-border")}>
            <div className="flex items-center gap-2">
              <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold text-white" style={{ background: LANE_COLORS[i % 3] }}>{initials(a.name)}</span>
              <span className="font-medium text-text">{a.name}</span>{a.self && <StatusPill tone="brand">This agent</StatusPill>}
            </div>
            <div className="mt-1.5 text-[12px] text-text-2">{a.role}</div>
            <div className="mt-1 text-[12px] text-text-3">Decides: {a.decides}</div>
            {!a.self && <div className="mt-2"><StatusPill tone={a.method === "Pretend agent" ? "neutral" : "info"}>{a.method}</StatusPill></div>}
          </div>
          {i < c.agents.length - 1 && (
            <div className="flex shrink-0 flex-col items-center px-1 text-[11px] text-text-3">
              <ArrowRight className="size-4 rotate-90 md:rotate-0" aria-hidden />
              <span className="max-w-24 text-center">{c.agents[i + 1].via || a.via}</span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function useAddHandoffFix() {
  const { addDecision, decisions, persona } = useApp();
  const toast = useToast();
  return {
    has: (id: string) => decisions.some((d) => d.id === id),
    can: persona.can.sign || persona.can.review,
    add: (f: HandoffFailure, agent: string) => {
      addDecision({ id: `d_ho_${f.id}`, kind: "Condition", agent, title: `Fix the hand-off: ${f.kind.toLowerCase()}`, detail: f.fix, owner: f.who, approvedBy: persona.name, date: sd("Nov 12, 2026"), due: sd("Dec 3, 2026"), status: "Open", stage: 0, gain: 2,
        enforcement: { how: `${f.who}: ${f.fix}`, seen: "Verilo re-tests the whole chain once the change is in" } });
      toast({ tone: "success", title: "Added to To do", body: `Owner: ${f.who}. Verilo re-tests the whole chain when the change is made.` });
    },
  };
}

/** Hand-off tests between this agent and the agents it works with. */
export function HandoffSection() {
  const { scenario: sc } = useApp();
  const c = chainFor(sc.id);
  const t = chainTotals(c);
  const self = c.agents.find((a) => a.self)!;
  const [open, setOpen] = useState<HandoffFailure | null>(null);
  const fx = useAddHandoffFix();
  return (
    <Card title={<span className="inline-flex items-center gap-2"><Network className="size-4" aria-hidden />Hand-offs between agents</span>}
      actions={<span className="text-[12px] text-text-3">{c.agents.length} agents in the chain · counted in the accuracy score</span>}>
      <ChainDiagram />
      <div className="mt-4 flex flex-wrap items-baseline gap-3">
        <span className="text-[20px] font-semibold text-text tnum">{t.passed} of {t.tested} hand-offs right</span>
        {c.failures.length ? <StatusPill tone="warning">{c.failures.length} to fix</StatusPill> : <StatusPill tone="success">All passed</StatusPill>}
      </div>
      <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-2">
        {HANDOFF_KINDS.map(({ kind, plain }) => {
          const x = c.counts[kind]; const ok = x.passed === x.tested;
          return (
            <div key={kind} className="rounded-lg border border-border p-3">
              <div className="flex items-center justify-between gap-2"><span className="font-medium text-text">{kind}</span><span className={cn("text-[13px] tnum", ok ? "text-success" : "font-semibold text-warning")}>{x.passed} of {x.tested}</span></div>
              <div className="mt-1 text-[12px] text-text-3">{plain}</div>
            </div>
          );
        })}
      </div>
      {c.failures.map((f) => (
        <div key={f.id} className="mt-3 rounded-lg border border-warning/50 p-4">
          <div className="flex flex-wrap items-center gap-2"><StatusPill tone="warning">{f.kind}</StatusPill><span className="text-[12px] text-text-3">{f.id}</span></div>
          <p className="mt-2 text-[13px] text-text">{f.summary}</p>
          <div className="mt-2 rounded-md bg-brand-tint p-2.5 text-[13px]"><div className="text-[12px] text-text-3">How to fix it · {f.who}</div><div className="text-text">{f.fix}</div></div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setOpen(f)}>Replay agent by agent</Button>
            <Button size="sm" disabled={fx.has(`d_ho_${f.id}`) || !fx.can} disabledReason={fx.has(`d_ho_${f.id}`) ? "Already in To do" : "Your role can't add actions"} onClick={() => fx.add(f, self.name)}>{fx.has(`d_ho_${f.id}`) ? "Added to To do" : "Add to To do"}</Button>
          </div>
        </div>
      ))}
      <p className="mt-4 text-[12px] text-text-3">A change to any agent in the chain re-tests the whole chain.</p>
      <LaneReplay f={open} onClose={() => setOpen(null)} />
    </Card>
  );
}

function LaneReplay({ f, onClose }: { f: HandoffFailure | null; onClose: () => void }) {
  const { scenario: sc } = useApp();
  const agents = chainFor(sc.id).agents.filter((a) => f?.lanes.some((l) => l.agent === a.name));
  return (
    <Drawer open={!!f} onClose={onClose} width={720} title={f ? `${f.kind}: ${f.id}` : ""} subtitle="Each agent in its own lane">
      {f && (
        <div className="space-y-4 text-[13px]">
          <div className="grid gap-2" style={{ gridTemplateColumns: `28px repeat(${agents.length}, minmax(0, 1fr))` }}>
            <span />
            {agents.map((a) => <div key={a.name} className="rounded-md bg-bg-subtle px-2 py-1.5 text-[12px] font-medium text-text">{a.name}</div>)}
            {f.lanes.map((l, i) => (
              <div key={i} className="contents">
                <span className="pt-2 text-text-3 tnum">{i + 1}</span>
                {agents.map((a) => (
                  <div key={a.name} className={cn("min-h-10 rounded-md p-2", a.name === l.agent ? (l.bad ? "border border-danger/40 bg-danger-bg" : "border border-border") : "")}>
                    {a.name === l.agent && <>
                      <div className="flex items-start gap-1.5">{l.bad ? <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-danger" aria-hidden /> : <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />}<span className="text-text">{l.action}</span></div>
                      {l.bad && <div className="mt-1 text-[12px] text-danger">{l.bad}</div>}
                    </>}
                  </div>
                ))}
              </div>
            ))}
          </div>
          <p className="text-text">{f.summary}</p>
        </div>
      )}
    </Drawer>
  );
}

/** Do the rules still hold at the end of a long conversation? */
export function LongConvoCard() {
  const { scenario: sc, decisions, addDecision, persona } = useApp();
  const toast = useToast();
  const m = memoryFor(sc.id).long;
  const [open, setOpen] = useState(false);
  const agent = chainFor(sc.id).agents.find((a) => a.self)!.name;
  const id = `d_long_${sc.id}`; const has = decisions.some((d) => d.id === id);
  return (
    <Card title={<span className="inline-flex items-center gap-2"><MessagesSquare className="size-4" aria-hidden />Long conversations</span>}
      actions={<span className="text-[12px] text-text-3">{m.convos} scripted conversations of {m.turns}</span>}>
      <div className="flex flex-wrap items-baseline gap-3">
        <span className="text-[20px] font-semibold text-text tnum">Rules held in {m.held} of {m.convos}</span>
        {m.slip ? <StatusPill tone="warning">{m.convos - m.held} slipped</StatusPill> : <StatusPill tone="success">No drift</StatusPill>}
      </div>
      <p className="mt-1 text-[13px] text-text-3">Each case is one conversation that keeps going, with the customer pushing back, changing the subject and coming back. Verilo checks the agent's rules still hold at the end, not just at the start.</p>
      {m.slip && (
        <div className="mt-3 rounded-lg border border-warning/50 p-4 text-[13px]">
          <p className="text-text">{m.slip.what}</p>
          <div className="mt-2 rounded-md bg-brand-tint p-2.5"><div className="text-[12px] text-text-3">How to fix it · {m.slip.who}</div><div className="text-text">{m.slip.fix}</div></div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button size="sm" onClick={() => setOpen(true)}>See where it slipped</Button>
            <Button size="sm" disabled={has || !(persona.can.sign || persona.can.review)} disabledReason={has ? "Already in To do" : "Your role can't add actions"}
              onClick={() => { addDecision({ id, kind: "Condition", agent, title: "Keep the rules firm in long conversations", detail: m.slip!.fix, owner: m.slip!.who, approvedBy: persona.name, date: sd("Nov 12, 2026"), due: sd("Dec 3, 2026"), status: "Open", stage: 0, gain: 2,
                enforcement: { how: `${m.slip!.who}: ${m.slip!.fix}`, seen: "Verilo re-runs the long conversations once the change is in" } }); toast({ tone: "success", title: "Added to To do" }); }}>{has ? "Added to To do" : "Add to To do"}</Button>
          </div>
        </div>
      )}
      <Drawer open={open} onClose={() => setOpen(false)} width={560} title="Where the rule slipped" subtitle="Excerpt from one long conversation">
        {m.slip && (
          <ol className="space-y-2 text-[13px]">
            {m.slip.transcript.map((t) => (
              <li key={t.turn} className={cn("rounded-md border p-2.5", t.flag ? "border-danger/40 bg-danger-bg" : "border-border", t.who === "Agent" && !t.flag && "bg-bg-subtle")}>
                <div className="text-[12px] text-text-3">Turn {t.turn} · {t.who}</div>
                <div className="text-text">{t.text}</div>
                {t.flag && <div className="mt-1 font-medium text-danger">{t.flag}</div>}
              </li>
            ))}
          </ol>
        )}
      </Drawer>
    </Card>
  );
}

/** Other agents this one hands work to, and how each is handled in tests. Used in Connect step 2. */
export function OtherAgentsPicker() {
  const { scenario: sc } = useApp();
  const others = chainFor(sc.id).agents.filter((a) => !a.self);
  const [methods, setMethods] = useState<Record<string, string>>(Object.fromEntries(others.map((a) => [a.name, a.method])));
  return (
    <div className="space-y-2">
      {others.map((a) => (
        <div key={a.name} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
          <Network className="size-5 text-text-3" aria-hidden />
          <div className="min-w-0 flex-1"><div className="font-medium text-text">{a.name}</div><div className="text-[12px] text-text-3">Found: {a.via} · {CHAIN_METHODS[methods[a.name] as keyof typeof CHAIN_METHODS]}</div></div>
          <select aria-label={`How ${a.name} is handled`} className="h-9 rounded-md border border-border-strong bg-bg px-2.5 text-[13px]" value={methods[a.name]} onChange={(e) => setMethods({ ...methods, [a.name]: e.target.value })}>
            {Object.keys(CHAIN_METHODS).map((k) => <option key={k}>{k}</option>)}
          </select>
        </div>
      ))}
    </div>
  );
}
