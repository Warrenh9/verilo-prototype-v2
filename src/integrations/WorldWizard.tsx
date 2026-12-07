import { useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Lock } from "lucide-react";
import { Badge, Button, Card, Stepper, useToast } from "../components/ui";
import { MethodPill } from "../components/testWorld";
import { useApp } from "../context/AppContext";
import { APP_CATALOG, METHODS, worldFor, type Method } from "../data/testWorld";
import { Field, inputCls } from "./fields";
import { PlatformLogo } from "./platforms";
import { cn } from "../lib/cn";

const STEPS = ["Pick the apps", "How each is copied", "What a good end result is", "Build and check"];

/** Connect an agent that works across several apps: Verilo builds a test world with a copy of each one. */
export function WorldWizard() {
  const { scenario: sc, persona } = useApp();
  const toast = useToast();
  const seed = worldFor(sc.id);
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<string[]>(() => seed.apps.map((a) => APP_CATALOG.find((c) => c.name === a.name || a.name.startsWith(c.name))?.id).filter((x): x is string => !!x).concat(["vm"]).filter((v, i, a) => a.indexOf(v) === i));
  const [methods, setMethods] = useState<Record<string, Method>>({});
  const [image, setImage] = useState("ami-0c55b159cbfafe1f0 (Windows Server 2022, operations desktop)");
  const [rules, setRules] = useState(seed.endChecks.join("\n"));
  const [never, setNever] = useState(seed.never.join("\n"));
  const [build, setBuild] = useState<number>(-1);
  const apps = APP_CATALOG.filter((a) => picked.includes(a.id));
  const m = (id: string) => methods[id] ?? APP_CATALOG.find((a) => a.id === id)!.method;
  const hasVm = apps.some((a) => m(a.id) === "Virtual desktop");
  const checks = [
    ...apps.map((a) => `${a.name}: ${m(a.id) === "Pretend app" ? "stand-in answering" : m(a.id) === "Sandbox copy" ? "sandbox reachable, test data loaded" : "virtual desktop started from your image"}`),
    "Network locked to these apps only",
    "Sample case run end to end and the end result read back from every app",
  ];
  const go = () => { setBuild(0); checks.forEach((_, i) => setTimeout(() => setBuild(i + 1), 500 * (i + 1))); };
  const done = build >= checks.length;

  return (
    <Card>
      <Stepper steps={STEPS} current={step} onSelect={(i) => i < step && setStep(i)} maxReached={step} />
      <div className="mt-6">
        {step === 0 && (
          <div>
            <p className="mb-3 text-[13px] text-text-3">Which apps does the agent read from or act in to do one job? Verilo builds a copy of each for every test case, so the agent can do the whole job, start to finish, without touching anything real.</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {APP_CATALOG.map((a) => {
                const on = picked.includes(a.id);
                return (
                  <button key={a.id} aria-pressed={on} onClick={() => setPicked(on ? picked.filter((x) => x !== a.id) : [...picked, a.id])}
                    className={cn("flex items-center gap-3 rounded-lg border p-3 text-left", on ? "border-ink ring-1 ring-ink" : "border-border hover:bg-bg-muted")}>
                    <PlatformLogo abbr={a.abbr} color={a.color} ink={a.ink} size={32} />
                    <span className="min-w-0 flex-1"><span className="block font-medium text-text">{a.name}</span><span className="block text-[12px] text-text-3">{a.method}</span></span>
                    {on && <CheckCircle2 className="size-4 text-brand-ink" aria-hidden />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-3">
            <p className="text-[13px] text-text-3">Verilo suggests the usual way for each app. Change it if your setup differs.</p>
            {apps.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-border p-3">
                <PlatformLogo abbr={a.abbr} color={a.color} ink={a.ink} size={32} />
                <div className="min-w-0 flex-1"><div className="font-medium text-text">{a.name}</div><div className="text-[12px] text-text-3">{METHODS[m(a.id)].how}</div></div>
                <select aria-label={`How ${a.name} is copied`} className={inputCls + " !mt-0 w-44"} value={m(a.id)} onChange={(e) => setMethods({ ...methods, [a.id]: e.target.value as Method })}>
                  {(Object.keys(METHODS) as Method[]).map((k) => <option key={k}>{k}</option>)}
                </select>
              </div>
            ))}
            {hasVm && (
              <div className="space-y-3 rounded-lg border border-border bg-bg-subtle p-4">
                <div className="font-medium text-text">Virtual desktop</div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Field label="Machine image" hint="Your own build, so the screens match what staff see."><input className={inputCls + " font-mono"} value={image} onChange={(e) => setImage(e.target.value)} /></Field>
                  <Field label="Where it runs"><select className={inputCls}><option>Your cloud account (recommended)</option><option>Verilo's isolated cloud</option></select></Field>
                </div>
                <div className="flex items-start gap-2 text-[12px] text-text-2"><Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />The desktop can only reach the other apps in this test world. A fresh one starts for each case and is deleted afterwards.</div>
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="A good end result, one per line" hint="Checked in every app after each case, not just in what the agent said."><textarea rows={6} className={inputCls + " h-auto py-2"} value={rules} onChange={(e) => setRules(e.target.value)} /></Field>
            <Field label="Never allowed, one per line" hint="One break fails the case."><textarea rows={6} className={inputCls + " h-auto py-2"} value={never} onChange={(e) => setNever(e.target.value)} /></Field>
          </div>
        )}

        {step === 3 && (
          <div>
            <div className="mb-3 flex flex-wrap gap-2">{apps.map((a) => <span key={a.id} className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-[12px]"><PlatformLogo abbr={a.abbr} color={a.color} ink={a.ink} size={18} />{a.name}<MethodPill m={m(a.id)} /></span>)}</div>
            <ul className="space-y-1.5 text-[13px]">
              {checks.map((c, i) => (
                <li key={c} className="flex items-center gap-2">
                  {build > i ? <CheckCircle2 className="size-4 text-success" aria-hidden /> : build === i ? <Loader2 className="size-4 animate-spin text-text-3" aria-hidden /> : <span className="size-4 rounded-full border border-border" />}
                  <span className={build > i ? "text-text" : "text-text-3"}>{c}</span>
                </li>
              ))}
            </ul>
            {done && <p className="mt-3 text-[13px] text-success">Test world ready. Each test case now runs across all {apps.length} apps, with a step-by-step replay in the results.</p>}
          </div>
        )}
      </div>
      <div className="mt-6 flex justify-between border-t border-border pt-4">
        <Button variant="ghost" icon={ArrowLeft} disabled={step === 0} onClick={() => setStep(step - 1)}>Back</Button>
        {step < 3 ? <Button variant="primary" iconRight={ArrowRight} disabled={step === 0 && picked.length < 2} disabledReason="Pick at least two apps" onClick={() => setStep(step + 1)}>Next</Button>
          : !done ? <Button variant="primary" loading={build >= 0} onClick={go}>Build the test world</Button>
          : <Button variant="primary" disabled={!persona.can.manageIntegrations} disabledReason="Your role can't change integrations"
              onClick={() => toast({ tone: "success", title: "Test world saved", body: `${apps.length} apps. See them on the agent's "Apps it uses" tab.` })}>Save</Button>}
      </div>
      {step === 0 && <p className="mt-2 text-[12px] text-text-3"><Badge>{picked.length} picked</Badge> Agents that only answer questions don't need this: use an HTTPS endpoint or agent platform instead.</p>}
    </Card>
  );
}
