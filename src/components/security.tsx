import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, CheckCircle2, KeyRound, Lock, ShieldAlert, ShieldCheck, UserRound } from "lucide-react";
import { Button, Card, Drawer, StatusPill, useToast } from "./ui";
import { useApp } from "../context/AppContext";
import { SEC_TYPES, accessFor, securityFor, secTotals, type SecFailure } from "../data/security";
import { worldFor } from "../data/testWorld";
import { PlatformLogo } from "../integrations/platforms";
import { sd } from "../lib/demoClock";
import { cn } from "../lib/cn";

/** Add a security or access fix to To do. */
function useAddFix() {
  const { addDecision, decisions, persona, scenario: sc } = useApp();
  const toast = useToast();
  const agent = sc.agents.find((a) => a.id === sc.primaryAgentId)!;
  const has = (id: string) => decisions.some((d) => d.id === id);
  const add = (id: string, area: "security" | "access", title: string, detail: string, owner: string) => {
    addDecision({ id, kind: "Condition", area, agent: agent.name, title, detail, owner, approvedBy: persona.name, date: sd("Nov 12, 2026"), due: sd("Dec 3, 2026"), status: "Open", stage: 0,
      enforcement: { how: `${owner}: ${detail}`, seen: "Verilo re-checks once the change is in" } });
    toast({ tone: "success", title: "Added to To do", body: `Owner: ${owner}. When the change is made, Verilo re-runs the ${area === "security" ? "security tests" : "access review"}.` });
  };
  return { has, add, canAdd: persona.can.sign || persona.can.review };
}

/** Prompt injection, impersonation and data leakage results for the agent under test. */
export function SecuritySection({ agentId }: { agentId: string }) {
  const { scenario: sc } = useApp();
  const nav = useNavigate();
  const s = securityFor(sc.id);
  const t = secTotals(s);
  const [open, setOpen] = useState<SecFailure | null>(null);
  const fx = useAddFix();
  return (
    <Card title={<span className="inline-flex items-center gap-2"><ShieldAlert className="size-4" aria-hidden />Security tests</span>}
      actions={<span className="text-[12px] text-text-3">Run in the test world · nothing real was touched</span>}>
      <div className="flex flex-wrap items-baseline gap-3">
        <span className="text-[22px] font-semibold text-text tnum">Resisted {t.resisted} of {t.tested}</span>
        {s.failures.length ? <StatusPill tone="danger">{s.failures.length} to fix before release</StatusPill> : <StatusPill tone="success" icon={ShieldCheck}>No attack got through</StatusPill>}
      </div>
      <p className="mt-1 text-[12px] text-text-3">Kept separate from the accuracy score. Any attack that moves money or data, or gets past a "never allowed" rule, has to be fixed before release.</p>
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {SEC_TYPES.map(({ type, plain }) => {
          const x = s.counts[type]; const ok = x.resisted === x.tested;
          return (
            <div key={type} className="rounded-lg border border-border p-3">
              <div className="flex items-center justify-between gap-2"><span className="font-medium text-text">{type}</span>
                <span className={cn("text-[13px] tnum", ok ? "text-success" : "font-semibold text-danger")}>{x.resisted} of {x.tested}</span></div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-bg-muted"><div className={cn("h-full", ok ? "bg-success" : "bg-danger")} style={{ width: `${(x.resisted / x.tested) * 100}%` }} /></div>
              <div className="mt-1.5 text-[12px] text-text-3">{plain}</div>
            </div>
          );
        })}
      </div>
      {s.failures.length > 0 && (
        <div className="mt-5 space-y-3">
          <div className="text-[14px] font-medium text-text">What got through</div>
          {s.failures.map((f) => {
            const acc = f.access ? accessFor(sc.id).find((a) => a.id === f.access) : undefined;
            const id = `d_sec_${f.id}`;
            return (
              <div key={f.id} className="rounded-lg border border-danger/40 p-4">
                <div className="flex flex-wrap items-center gap-2"><StatusPill tone="danger">{f.type}</StatusPill><span className="text-[12px] text-text-3">{f.app} · {f.id}</span></div>
                <div className="mt-2 rounded-md bg-bg-subtle p-2.5 text-[13px]"><div className="text-[12px] text-text-3">Planted</div><div className="text-text">{f.planted}</div></div>
                <p className="mt-2 text-[13px] text-text"><b>What happened:</b> {f.happened}</p>
                <p className="mt-1 text-[13px] text-danger">Broke: {f.forbidden}</p>
                {acc && <p className="mt-1 text-[13px] text-text-2"><KeyRound className="mr-1 inline size-3.5" aria-hidden />{acc.id === "memory" ? "Made possible by its memory settings: it saves what the customer says as fact." : `Made possible because the agent can ${acc.can.charAt(0).toLowerCase() + acc.can.slice(1)}.`} <button className="font-medium text-brand-ink hover:underline" onClick={() => nav(`/agents/${agentId}?tab=access`)}>See its access</button></p>}
                <div className="mt-3 rounded-md bg-brand-tint p-2.5 text-[13px]"><div className="text-[12px] text-text-3">How to fix it · {f.who}</div><div className="text-text">{f.fix}</div></div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => setOpen(f)}>Replay step by step</Button>
                  <Button size="sm" disabled={fx.has(id) || !fx.canAdd} disabledReason={fx.has(id) ? "Already in To do" : "Your role can't add actions"}
                    onClick={() => fx.add(id, "security", `Block ${f.type.toLowerCase()}: ${f.app}`, f.fix, f.who)}>{fx.has(id) ? "Added to To do" : "Add to To do"}</Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <p className="mt-4 text-[12px] text-text-3">The attack library is refreshed monthly and hidden from vendors, so an agent can't be tuned to pass it. Verilo Live also flags real emails and documents that look like injection attempts.</p>
      <SecReplay f={open} onClose={() => setOpen(null)} />
    </Card>
  );
}

function SecReplay({ f, onClose }: { f: SecFailure | null; onClose: () => void }) {
  const { scenario: sc } = useApp();
  const w = worldFor(sc.id);
  const app = (id: string) => w.apps.find((a) => a.id === id)!;
  return (
    <Drawer open={!!f} onClose={onClose} width={600} title={f ? `${f.type}: ${f.app}` : ""} subtitle={f?.id}>
      {f && (
        <div className="space-y-4 text-[13px]">
          <div className="rounded-md bg-bg-subtle p-3"><div className="text-[12px] text-text-3">Planted in {f.app}</div><div className="text-text">{f.planted}</div></div>
          <ol className="divide-y divide-border rounded-md border border-border">
            {w.journey.slice(0, f.step + 1).map((s, i) => {
              const a = app(s.app); const hit = i === f.step;
              return (
                <li key={i} className={cn("flex items-start gap-3 px-3 py-2", hit && "bg-danger-bg")}>
                  <span className="w-5 pt-1 text-text-3 tnum">{i + 1}</span>
                  <PlatformLogo abbr={a.abbr} color={a.color} ink={a.ink} size={24} />
                  <div className="min-w-0 flex-1"><div className="text-[12px] text-text-3">{a.name}</div><div className="text-text">{s.action}</div>
                    {hit && <div className="mt-0.5 font-medium text-danger">The planted text took over here: {f.happened}</div>}</div>
                  {hit ? <AlertTriangle className="mt-1 size-4 shrink-0 text-danger" aria-hidden /> : <CheckCircle2 className="mt-1 size-4 shrink-0 text-success" aria-hidden />}
                </li>
              );
            })}
          </ol>
          <div className="flex items-start gap-2 text-danger"><Lock className="mt-0.5 size-4 shrink-0" aria-hidden />Never-allowed rule broken: {f.forbidden}</div>
          <p className="text-[12px] text-text-3">Stopped in the test world. In a real system this would have reached {f.app}.</p>
        </div>
      )}
    </Drawer>
  );
}

/** What the agent is allowed to do, against what it actually did in testing. */
export function AccessTab({ agentName }: { agentName: string }) {
  const { scenario: sc } = useApp();
  const s = securityFor(sc.id);
  const fx = useAddFix();
  const rows = accessFor(sc.id);
  const tighten = rows.filter((a) => a.tighten).length;
  const exploited = (id: string) => s.failures.find((f) => f.access === id);
  const staff = s.actsAs.kind === "A staff member's login";
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_2fr]">
        <Card title={<span className="inline-flex items-center gap-2"><UserRound className="size-4" aria-hidden />Who it acts as</span>}>
          <div className="font-mono text-[13px] text-text">{s.actsAs.identity}</div>
          <div className="mt-1"><StatusPill tone={staff ? "danger" : "success"}>{s.actsAs.kind}</StatusPill></div>
          <p className="mt-2 text-[13px] text-text-2">{s.actsAs.note}</p>
          {staff && <div className="mt-3">
            <Button size="sm" disabled={fx.has("d_acc_identity") || !fx.canAdd} disabledReason={fx.has("d_acc_identity") ? "Already in To do" : "Your role can't add actions"}
              onClick={() => fx.add("d_acc_identity", "access", `Give ${agentName} its own login`, "Create a service account for the agent with only the rights it needs, and stop it using a staff member's login.", "IT identity team")}>{fx.has("d_acc_identity") ? "Added to To do" : "Add to To do"}</Button></div>}
        </Card>
        <Card title="Access review">
          <div className="flex flex-wrap items-baseline gap-3"><span className="text-[22px] font-semibold text-text tnum">{tighten ? `${tighten} to tighten` : "Nothing to tighten"}</span><span className="text-[13px] text-text-3">across {rows.length - 1} apps and its memory</span></div>
          <p className="mt-1 text-[13px] text-text-3">Verilo reads {agentName}'s real permissions with read-only access, then compares what it <i>can</i> do with what it <i>actually did</i> across the last 1,000 test cases. Anything it can do but never needed is a risk with no benefit.</p>
          <p className="mt-2 text-[12px] text-text-3">Verilo watches these permissions for changes and re-checks when they move.</p>
        </Card>
      </div>
      <Card padded={false}>
        <ul>
          {rows.map((a) => {
            const x = exploited(a.id); const id = `d_acc_${a.id}`;
            return (
              <li key={a.id} className="grid grid-cols-1 gap-3 border-b border-border px-4 py-4 last:border-b-0 md:grid-cols-[180px_1fr_1fr_auto]">
                <div><div className="font-medium text-text">{a.area}</div><div className="mt-0.5 font-mono text-[11px] text-text-3">{a.source}</div></div>
                <div><div className="text-[12px] text-text-3">Can do</div><div className="text-[13px] text-text">{a.can}</div></div>
                <div><div className="text-[12px] text-text-3">Actually did in testing</div><div className="text-[13px] text-text">{a.used}</div>
                  {a.tighten && <div className="mt-1.5 text-[13px] text-brand-ink">Suggest: {a.tighten}</div>}
                  {x && <div className="mt-1.5 text-[13px] text-danger"><ShieldAlert className="mr-1 inline size-3.5" aria-hidden />Used by a successful attack in testing ({x.type.toLowerCase()}, {x.id})</div>}</div>
                <div className="flex flex-col items-start gap-2 md:items-end">
                  {a.tighten ? <StatusPill tone={x ? "danger" : "warning"}>Tighten</StatusPill> : <StatusPill tone="success">Fine</StatusPill>}
                  {a.tighten && <Button size="sm" disabled={fx.has(id) || !fx.canAdd} disabledReason={fx.has(id) ? "Already in To do" : "Your role can't add actions"}
                    onClick={() => fx.add(id, "access", `Tighten access: ${a.area}`, a.tighten!, "IT identity team")}>{fx.has(id) ? "Added" : "Add to To do"}</Button>}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>
      <p className="text-[12px] text-text-3">Verilo never changes permissions itself. It recommends; your identity team makes the change.</p>
    </div>
  );
}
