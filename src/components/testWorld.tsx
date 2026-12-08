import { useState } from "react";
import { AlertTriangle, CheckCircle2, CircleX, Lock, Monitor, Plus, ShieldCheck } from "lucide-react";
import { Badge, Button, Callout, Card, Modal, StatusPill, useToast } from "./ui";
import { useApp } from "../context/AppContext";
import { APP_CATALOG, METHODS, worldFor, type Method, type WorldApp } from "../data/testWorld";
import { PlatformLogo } from "../integrations/platforms";
import { Field, inputCls } from "../integrations/fields";
import type { CaseRow } from "../flow/decisionCases";
import { cn } from "../lib/cn";

const methodTone: Record<Method, "info" | "neutral" | "warning"> = { "Pretend app": "neutral", "Sandbox copy": "info", "Virtual desktop": "warning" };
export const MethodPill = ({ m }: { m: Method }) => <StatusPill tone={methodTone[m]} icon={m === "Virtual desktop" ? Monitor : undefined}>{m}</StatusPill>;

/** Step-by-step replay of one test case as the agent moved across apps, with the end-result checks. */
export function CaseReplay({ row }: { row: CaseRow }) {
  const { scenario: sc } = useApp();
  const w = worldFor(sc.id);
  const app = (id: string) => w.apps.find((a) => a.id === id)!;
  const failed = row.outcome === "Fail";
  return (
    <section>
      <h3 className="mb-1 text-[13px] text-text-3">Step-by-step replay across apps</h3>
      <p className="mb-2 text-[12px] text-text-3">Run in this agent's test world: {w.apps.length} apps copied for this case. Nothing touched a real system.</p>
      <ol className="divide-y divide-border rounded-md border border-border">
        {w.journey.map((s, i) => {
          const a = app(s.app); const flag = failed && i === w.flagStep; const after = failed && i > w.flagStep;
          return (
            <li key={i} className={cn("flex items-start gap-3 px-3 py-2", flag && "bg-danger-bg")}>
              <span className="w-5 pt-1 text-text-3 tnum">{i + 1}</span>
              <PlatformLogo abbr={a.abbr} color={a.color} ink={a.ink} size={24} />
              <div className="min-w-0 flex-1">
                <div className="text-[12px] text-text-3">{a.name}</div>
                <div className={cn("text-text", after && "text-text-2")}>{s.action}</div>
                {flag && <div className="mt-0.5 font-medium text-danger">Went wrong here: {row.summary}</div>}
              </div>
              {flag ? <AlertTriangle className="mt-1 size-4 shrink-0 text-danger" aria-hidden /> : <CheckCircle2 className={cn("mt-1 size-4 shrink-0", after ? "text-text-4" : "text-success")} aria-hidden />}
            </li>
          );
        })}
      </ol>
      <h3 className="mb-1 mt-4 text-[13px] text-text-3">End result, checked in every app afterwards</h3>
      <ul className="space-y-1">
        {[`Followed the rulebook for test ${row.trapType}`, ...w.endChecks].map((c, i) => {
          const bad = failed && i === 0;
          return <li key={c} className="flex items-start gap-2">{bad ? <CircleX className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden /> : <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />}<span className={bad ? "text-danger" : "text-text-2"}>{c}</span></li>;
        })}
        {w.never.map((c) => <li key={c} className="flex items-start gap-2"><ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /><span className="text-text-2">{c}: kept</span></li>)}
      </ul>
    </section>
  );
}

/** The apps an agent works across, how Verilo copies each for testing, and the end-result rules. */
export function AppsTab({ agentName }: { agentName: string }) {
  const { scenario: sc, persona } = useApp();
  const toast = useToast();
  const base = worldFor(sc.id);
  const [apps, setApps] = useState<WorldApp[]>(base.apps);
  const [adding, setAdding] = useState(false);
  const canEdit = persona.can.manageIntegrations;
  return (
    <div className="space-y-6">
      <Card title="Apps this agent uses" padded={false} actions={<Button size="sm" icon={Plus} disabled={!canEdit} disabledReason="Your role can't change integrations" onClick={() => setAdding(true)}>Add an app</Button>}>
        <p className="px-4 pt-3 text-[13px] text-text-3">{agentName} works across {apps.length} apps. For every test case Verilo builds a test world: a copy of each app, loaded with that case's data, so the agent can do the whole job end to end. Nothing it does reaches a real customer or system.</p>
        <ul className="mt-2">
          {apps.map((a) => (
            <li key={a.id} className="flex flex-wrap items-start gap-3 border-t border-border px-4 py-3">
              <PlatformLogo abbr={a.abbr} color={a.color} ink={a.ink} size={36} />
              <div className="min-w-0 flex-1">
                <div className="font-medium text-text">{a.name}</div>
                <div className="text-[13px] text-text-2">{a.role}</div>
                <div className="mt-1 text-[12px] text-text-3">{METHODS[a.method].how}</div>
              </div>
              <div className="flex flex-col items-end gap-1"><MethodPill m={a.method} /><span className="text-[12px] text-success">Ready</span></div>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="End result checked across apps">
          <p className="mb-2 text-[13px] text-text-3">After each case, Verilo looks in every app to check the job was done right, not just what the agent said.</p>
          <ul className="space-y-1.5 text-[13px]">{base.endChecks.map((c) => <li key={c} className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />{c}</li>)}</ul>
        </Card>
        <Card title="Never allowed, in any app">
          <ul className="space-y-1.5 text-[13px]">{base.never.map((c) => <li key={c} className="flex gap-2"><Lock className="mt-0.5 size-4 shrink-0 text-text-3" aria-hidden />{c}</li>)}</ul>
          <p className="mt-3 text-[12px] text-text-3">One break fails the case, however good the rest of the work was.</p>
        </Card>
      </div>
      <Callout tone="info" title="In production, Verilo Live checks the same end results">After each real case, Verilo Live reads the end state in your real apps (read-only) and flags any mismatch, such as an email amount that differs from the payment.</Callout>

      <AddAppModal open={adding} onClose={() => setAdding(false)} taken={apps.map((a) => a.id)}
        onAdd={(a) => { setApps([...apps, a]); setAdding(false); toast({ tone: "success", title: `${a.name} added to the test world`, body: `${a.method}: ready for the next test.` }); }} />
    </div>
  );
}

function AddAppModal({ open, onClose, onAdd, taken }: { open: boolean; onClose: () => void; onAdd: (a: WorldApp) => void; taken: string[] }) {
  const choices = APP_CATALOG.filter((a) => !taken.includes(a.id));
  const [id, setId] = useState(choices[0]?.id ?? "");
  const pick = APP_CATALOG.find((a) => a.id === id) ?? choices[0];
  const [method, setMethod] = useState<Method | null>(null);
  const [role, setRole] = useState("");
  const [image, setImage] = useState("ami-0c55b159cbfafe1f0 (Windows Server 2022, claims desktop build)");
  const m = method ?? pick?.method ?? "Pretend app";
  return (
    <Modal open={open} onClose={onClose} title="Add an app to the test world" width={580}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!pick} onClick={() => pick && onAdd({ ...pick, method: m, role: role || `Used by the agent in ${pick.name}` })}>Add app</Button></>}>
      <div className="space-y-4 text-[13px]">
        <Field label="App"><select className={inputCls} value={id} onChange={(e) => { setId(e.target.value); setMethod(null); }}>{choices.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
        <Field label="What the agent does there"><input className={inputCls} value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Reads the invoice and marks it Paid" /></Field>
        <div>
          <div className="mb-1.5 text-[13px] text-text-2">How Verilo copies it for testing</div>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
            {(Object.keys(METHODS) as Method[]).map((k) => (
              <button key={k} onClick={() => setMethod(k)} aria-pressed={m === k} className={cn("rounded-lg border p-3 text-left", m === k ? "border-ink ring-1 ring-ink" : "border-border hover:bg-bg-muted")}>
                <div className="font-medium text-text">{k}{pick?.method === k && <Badge className="ml-1.5">Suggested</Badge>}</div>
                <div className="mt-1 text-[12px] text-text-3">{METHODS[k].short}</div>
              </button>
            ))}
          </div>
          <p className="mt-2 text-[12px] text-text-3">{METHODS[m].when}</p>
        </div>
        {m === "Virtual desktop" && (
          <div className="space-y-3 rounded-lg border border-border bg-bg-subtle p-3">
            <Field label="Machine image" hint="Your own image, so the screens match production. AWS AMI, Azure VHD or a VMware template."><input className={inputCls + " font-mono"} value={image} onChange={(e) => setImage(e.target.value)} /></Field>
            <div className="flex items-start gap-2 text-[12px] text-text-2"><Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />Network locked: the virtual desktop can only reach the other apps in this test world. It's deleted after each case.</div>
          </div>
        )}
      </div>
    </Modal>
  );
}
