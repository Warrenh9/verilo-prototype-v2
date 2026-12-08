import { Link } from "react-router-dom";
import { ArrowRight, Bot, BookOpen, Brain, FlaskConical, MessageSquareText, Wrench } from "lucide-react";
import { Card, Mono, StatusPill } from "../components/ui";
import { ConnectionTest, stepsForTools } from "../components/domain";
import { useQualify } from "../context/QualifyContext";
import { useApp } from "../context/AppContext";
import { flowAgentIds, versionsFor } from "./versions";
import { cn } from "../lib/cn";

export function ConnectStep() {
  const { agentId, setAgentId, setConnectionTested } = useQualify();
  const { scenario: sc, agents } = useApp();
  const ids = flowAgentIds(sc);
  const choices = agents.filter((a) => ids.includes(a.id));
  const agent = agents.find((a) => a.id === agentId) ?? choices[0];
  const v = versionsFor(sc, agent.id);
  const p = agent.profile;

  return (
    <div className="space-y-6">
      <Card title="Agent">
        <div role="radiogroup" aria-label="Agent" className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {choices.map((a) => {
            const on = a.id === agent.id;
            return (
              <button key={a.id} role="radio" aria-checked={on} onClick={() => { setAgentId(a.id); setConnectionTested(false); }}
                className={cn("rounded-lg border p-4 text-left", on ? "border-ink ring-1 ring-ink" : "border-border hover:bg-bg-muted")}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 font-medium text-text">{a.sandbox ? <FlaskConical className="size-4" aria-hidden /> : <Bot className="size-4" aria-hidden />}{a.name}</div>
                  <span className={cn("mt-0.5 size-4 rounded-full border", on ? "border-[5px] border-ink" : "border-border-strong")} aria-hidden />
                </div>
                <div className="mt-1 text-[13px] text-text-3">{a.vendor} · {a.modelFamily}</div>
                <div className="mt-2">{a.sandbox ? <StatusPill tone="info">Works offline</StatusPill> : <StatusPill tone="brand">Verified · {a.connection}</StatusPill>}</div>
              </button>
            );
          })}
        </div>
        <Link to="/integrations" className="mt-3 inline-flex items-center gap-1 text-[13px] text-brand-ink hover:underline">Connect a different agent<ArrowRight className="size-3.5" /></Link>
      </Card>

      <Card title="Versions to compare">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {([["Current", v.current, "Live today"], ["Candidate", v.candidate, "Proposed change"]] as const).map(([k, x, note]) => (
            <div key={k} className="rounded-lg border border-border p-4">
              <div className="text-[12px] font-medium text-text-3">{k} · {note}</div>
              <div className="mt-1 text-[16px] font-semibold text-text">{x.label}</div>
              <div className="mt-1 text-[12px] text-text-3">Pinned snapshot <Mono>{x.snapshot}</Mono></div>
            </div>
          ))}
        </div>
        {!agent.sandbox && (
          <table className="mt-4 w-full text-[13px]">
            <thead className="text-left text-text-3"><tr><th className="pb-1.5 font-medium">What changed</th><th className="pb-1.5 font-medium">Current</th><th className="pb-1.5 font-medium">Candidate</th></tr></thead>
            <tbody>{sc.change.whatChanged.map((w) => (
              <tr key={w.area} className="border-t border-border"><td className="py-2 pr-3 text-text">{w.area}</td><td className="py-2 pr-3">{w.before}</td><td className={cn("py-2", !/unchanged/i.test(w.after) && "font-medium text-text")}>{w.after}</td></tr>
            ))}</tbody>
          </table>
        )}
        <p className="mt-3 text-[13px] text-text-3">
          Both versions answer the same cases in a harness where nothing real moves. Reviewer agents from {agent.modelFamily}, the agent's own model family, are excluded.
        </p>
      </Card>

      {p && (
        <Card title="What the agent was given" actions={<Link to={`/agents/${agent.id}?tab=setup`} className="inline-flex items-center gap-1 text-[13px] text-brand-ink hover:underline">Full agent setup<ArrowRight className="size-3.5" /></Link>}>
          <p className="mb-3 text-[13px] text-text-3">Captured from the agent through {p.syncedVia}, last synced {p.lastSynced}. The checkers use this to know what the agent was told, which tools it could call and what it could remember.</p>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Mini icon={MessageSquareText} label="Instructions" value={p.instructions.version} note={`Updated ${p.instructions.updated}`} />
            <Mini icon={Wrench} label="Tools" value={`${p.tools.length} tools`} note={`${p.tools.filter((t) => t.inTests === "Blocked in tests").length} blocked in tests`} />
            <Mini icon={BookOpen} label="Knowledge" value={`${p.knowledge.length} sources`} note={p.knowledge.map((k) => k.name).join(", ")} />
            <Mini icon={Brain} label="Memory" value={p.memory.kind} note={`${p.memory.scope} · ${p.memory.retention}`} />
          </div>
        </Card>
      )}

      <Card title="Connection" actions={agent.sandbox ? <StatusPill tone="info">Sandbox · local</StatusPill> : <StatusPill tone="brand">Verified</StatusPill>}>
        <p className="mb-4 text-[13px]">
          {agent.sandbox
            ? "The sandbox agent runs in your browser, so the demo never depends on network access."
            : `Live through ${agent.connection}. ${agent.vendor} declared the model family and pinned version; every connection must.`}
        </p>
        <ConnectionTest onDone={() => setConnectionTested(true)} steps={p && sc.id !== "tallowood" ? stepsForTools(p.tools) : undefined} />
      </Card>
    </div>
  );
}

function Mini({ icon: Icon, label, value, note }: { icon: typeof Bot; label: string; value: string; note: string }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <div className="flex items-center gap-1.5 text-[12px] text-text-3"><Icon className="size-3.5" aria-hidden />{label}</div>
      <div className="mt-1 text-[14px] font-medium text-text">{value}</div>
      <div className="mt-0.5 line-clamp-2 text-[12px] text-text-3">{note}</div>
    </div>
  );
}
