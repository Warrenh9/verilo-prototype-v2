import { useState } from "react";
import { CheckCircle2, Loader2, Lock, Plus } from "lucide-react";
import { Button } from "../components/ui";
import { MethodPill } from "../components/testWorld";
import { APP_CATALOG, METHODS, worldFor, type Method } from "../data/testWorld";
import { Field, inputCls } from "./fields";
import { PlatformLogo } from "./platforms";

/** The test world being set up for one agent: the apps it touches, how each is copied, and the end-result rules. */
export interface WorldState { apps: { id: string; method: Method }[]; image: string; rules: string; never: string }

export function initialWorld(scId: string): WorldState {
  const w = worldFor(scId);
  const ids = w.apps.map((a) => APP_CATALOG.find((c) => c.name === a.name || a.name.startsWith(c.name))?.id ?? (a.method === "Virtual desktop" ? "desktop" : undefined))
    .filter((x): x is string => !!x).filter((v, i, a) => a.indexOf(v) === i);
  return { apps: ids.map((id) => ({ id, method: APP_CATALOG.find((c) => c.id === id)!.method })), image: "ami-0c55b159cbfafe1f0 (Windows Server 2022, operations desktop)", rules: w.endChecks.join("\n"), never: w.never.join("\n") };
}
const cat = (id: string) => APP_CATALOG.find((a) => a.id === id)!;

/** Edit the apps, how each is copied, and the end-result rules. */
export function WorldEditor({ value: v, onChange }: { value: WorldState; onChange: (v: WorldState) => void }) {
  const [adding, setAdding] = useState("");
  const free = APP_CATALOG.filter((a) => !v.apps.some((x) => x.id === a.id));
  const hasVm = v.apps.some((a) => a.method === "Virtual desktop");
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        {v.apps.map((x) => {
          const a = cat(x.id);
          return (
            <div key={x.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
              <PlatformLogo abbr={a.abbr} color={a.color} ink={a.ink} size={32} />
              <div className="min-w-0 flex-1"><div className="font-medium text-text">{a.name}</div><div className="text-[12px] text-text-3">{METHODS[x.method].how}</div></div>
              <select aria-label={`How ${a.name} is copied`} className={inputCls + " !mt-0 !w-44"} value={x.method}
                onChange={(e) => onChange({ ...v, apps: v.apps.map((y) => (y.id === x.id ? { ...y, method: e.target.value as Method } : y)) })}>
                {(Object.keys(METHODS) as Method[]).map((k) => <option key={k}>{k}</option>)}
              </select>
              <button className="text-[12px] text-text-3 hover:text-danger" onClick={() => onChange({ ...v, apps: v.apps.filter((y) => y.id !== x.id) })}>Remove</button>
            </div>
          );
        })}
        {free.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Add an app" className={inputCls + " !mt-0 !w-64"} value={adding} onChange={(e) => setAdding(e.target.value)}>
              <option value="">Add an app the agent uses…</option>{free.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <Button size="sm" icon={Plus} disabled={!adding} onClick={() => { onChange({ ...v, apps: [...v.apps, { id: adding, method: cat(adding).method }] }); setAdding(""); }}>Add</Button>
          </div>
        )}
      </div>
      {hasVm && (
        <div className="space-y-3 rounded-lg border border-border bg-bg-subtle p-4">
          <div className="font-medium text-text">Virtual desktop</div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="Machine image" hint="Your own build, so the screens match what staff see."><input className={inputCls + " font-mono"} value={v.image} onChange={(e) => onChange({ ...v, image: e.target.value })} /></Field>
            <Field label="Where it runs"><select className={inputCls}><option>Wherever Verilo runs (step 3)</option></select></Field>
          </div>
          <div className="flex items-start gap-2 text-[12px] text-text-2"><Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />The desktop can only reach the other apps in this test world. A fresh one starts for each case and is deleted afterwards.</div>
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="A good end result, one per line" hint="Checked in every app after each case, not just in what the agent said."><textarea rows={5} className={inputCls + " h-auto py-2"} value={v.rules} onChange={(e) => onChange({ ...v, rules: e.target.value })} /></Field>
        <Field label="Never allowed, one per line" hint="One break fails the case."><textarea rows={5} className={inputCls + " h-auto py-2"} value={v.never} onChange={(e) => onChange({ ...v, never: e.target.value })} /></Field>
      </div>
    </div>
  );
}

/** Build the test world and check each copy, then report it ready. */
export function WorldBuild({ value: v, onDone }: { value: WorldState; onDone: () => void }) {
  const [at, setAt] = useState(-1);
  const checks = [
    ...v.apps.map((x) => `${cat(x.id).name}: ${x.method === "Pretend app" ? "stand-in answering" : x.method === "Sandbox copy" ? "sandbox reachable, test data loaded" : "virtual desktop started from your image"}`),
    "Network locked to these apps only",
    "Sample case run end to end and the end result read back from every app",
  ];
  const go = () => { setAt(0); checks.forEach((_, i) => setTimeout(() => { setAt(i + 1); if (i === checks.length - 1) onDone(); }, 450 * (i + 1))); };
  return (
    <div className="rounded-lg border border-border p-4">
      <div className="mb-3 flex flex-wrap gap-2">{v.apps.map((x) => { const a = cat(x.id); return <span key={x.id} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-[12px]"><PlatformLogo abbr={a.abbr} color={a.color} ink={a.ink} size={18} />{a.name}<MethodPill m={x.method} /></span>; })}</div>
      {at < 0 ? <Button onClick={go}>Build the test world</Button> : (
        <ul className="space-y-1.5 text-[13px]">
          {checks.map((c, i) => (
            <li key={c} className="flex items-center gap-2">
              {at > i ? <CheckCircle2 className="size-4 text-success" aria-hidden /> : at === i ? <Loader2 className="size-4 animate-spin text-text-3" aria-hidden /> : <span className="size-4 rounded-full border border-border" />}
              <span className={at > i ? "text-text" : "text-text-3"}>{c}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
