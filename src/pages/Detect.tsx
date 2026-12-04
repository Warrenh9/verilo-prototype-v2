import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowRight, Bell, Bot, BookOpen, Cpu, FolderSync, Plus, Radar, RefreshCw, ScrollText, Activity, type LucideIcon } from "lucide-react";
import { Button, Card, Modal, PageHeader, StatTile, StatusPill, Switch, useToast } from "../components/ui";
import { stageOf, type DecisionItem } from "../data/governance";
import { ConditionTrack } from "../components/governance";
import { sd } from "../lib/demoClock";
import { DecisionPill } from "../components/domain";
import { useApp } from "../context/AppContext";
import type { DetectedChange, DetectSource } from "../scenarios/types";
import { cn } from "../lib/cn";

const CATS: { key: DetectSource["category"]; icon: LucideIcon; blurb: string }[] = [
  { key: "Model and vendor", icon: Cpu, blurb: "New models, retirements and vendor releases, often announced weeks ahead." },
  { key: "Rules and policies", icon: ScrollText, blurb: "New versions of the policies behind your signed rule cards, and regulator updates." },
  { key: "Agent setup", icon: Bot, blurb: "Instructions, tools, knowledge and memory: anything that changes what the agent is told or can do." },
  { key: "Behavior", icon: Activity, blurb: "Changes nobody announced, caught by asking the same questions every night." },
];

const AUTOMATIONS = [
  { id: "record", title: "Record what changed", body: "Keep the before and after side by side, with a fingerprint of each, in the audit log." },
  { id: "notify", title: "Tell the owner", body: "Email and Teams or Slack message to the agent's business owner and model risk." },
  { id: "smoke", title: "Run a smoke test within the hour", body: "50 cases on the changed version, so you know straight away if something broke." },
  { id: "qualify", title: "Open a full qualification for high-risk changes", body: "Model, vendor, instruction and rule changes get a 1,000-case comparison ready to start." },
  { id: "hold", title: "Ask the vendor to hold the release", body: "Where the vendor uses Verilo Connect, the release waits until you approve it." },
  { id: "remind", title: "Remind before deadlines", body: "60, 30 and 7 days before a forced retirement or go-live date." },
];

const ADD = [
  { icon: FolderSync, name: "Document library", body: "SharePoint, OneDrive, Google Drive or Confluence (read-only)." },
  { icon: Cpu, name: "Model provider", body: "Deprecation pages and model-list APIs for any provider you use." },
  { icon: Bot, name: "Agent platform", body: "Configuration and publish events from your agent platform." },
  { icon: BookOpen, name: "Knowledge base", body: "Version changes in the collections an agent reads from." },
  { icon: RefreshCw, name: "Webhook", body: "Any system can tell Verilo about a change by sending one message." },
  { icon: ScrollText, name: "Regulator feed", body: "" },
];

const now = () => new Date().toLocaleString("en-US", { timeZone: "America/New_York", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function DetectPage() {
  const nav = useNavigate();
  const toast = useToast();
  const { scenario: sc, persona, workspace, region, decisions, addDecision } = useApp();
  const [accepting, setAccepting] = useState<DetectedChange | null>(null);
  const fixes = decisions.filter((d) => d.kind === "Condition" && d.fixChange);
  const settledBy = (id: string) => decisions.find((x) => x.changeId === id && (x.status === "Active" || x.kind === "Qualification decision"));
  const [checked, setChecked] = useState<Record<string, string>>({});
  const [scanning, setScanning] = useState(false);
  const [auto, setAuto] = useState<Record<string, boolean>>(Object.fromEntries(AUTOMATIONS.map((a) => [a.id, true])));
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(sc.detected.find((d) => d.status === "Action needed")?.id ?? null);
  const src = (id: string) => sc.detectSources.find((s) => s.id === id);
  const action = sc.detected.filter((d) => d.status === "Action needed" && !settledBy(d.id)).length;
  const jump = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const { hash } = useLocation();
  useEffect(() => { if (hash) setTimeout(() => jump(hash.slice(1)), 50); }, [hash]);
  const canEdit = persona.can.manageIntegrations;

  const scan = () => {
    setScanning(true);
    setTimeout(() => {
      const t = now();
      setChecked(Object.fromEntries(sc.detectSources.map((s) => [s.id, t])));
      setScanning(false);
      toast({ tone: "success", title: `Checked ${sc.detectSources.length} sources`, body: "No new changes since the last check." });
    }, 1600);
  };

  return (
    <>
      <PageHeader title="Detect changes" description={`Verilo watches everything that can change how ${workspace.name}'s agents behave, on its own, and acts the moment something moves. Nobody has to remember to check.`}
        actions={<>
          <Button icon={RefreshCw} loading={scanning} onClick={scan}>Check everything now</Button>
          <Button variant="primary" icon={Plus} onClick={() => setAdding(true)} disabled={!canEdit} disabledReason="Your role can't add sources">Add a source</Button>
        </>} />

      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile label="Sources watched" value={sc.detectSources.length} icon={Radar} hint="Across 4 areas" onClick={() => jump("watched")} cta="See what is watched" />
        <StatTile label="Changes found (30 days)" value={sc.detected.length} icon={Bell} hint={`${sc.detected.filter((d) => d.automatic).length} handled automatically`} onClick={() => jump("changes")} cta="See the changes" />
        <StatTile label="Need a decision" value={action} icon={ScrollText} tone={action ? "warning" : undefined} hint={action ? "Waiting on you" : "Nothing waiting"} onClick={() => { const first = sc.detected.find((d) => d.status === "Action needed" && !settledBy(d.id)); if (first) setOpen(first.id); jump("changes"); }} cta={action ? "Open the first one" : "See the changes"} />
        <StatTile label="Last full check" value={checked.model ? "Just now" : sc.detectSources[0]?.lastChecked.split(", ").pop() ?? "—"} icon={RefreshCw} hint={checked.model ?? sc.detectSources[0]?.lastChecked} onClick={scan} cta="Check everything now" />
      </div>

      <div id="changes" className="scroll-mt-20" />
      <Card title="Changes found" className="mb-6" padded={false}>
        <ul>
          {sc.detected.map((d) => <ChangeRow key={d.id} d={d} source={src(d.sourceId)} open={open === d.id} onToggle={() => setOpen(open === d.id ? null : d.id)} settled={settledBy(d.id)} onSeeDecision={() => nav("/decisions")}
            onAccept={d.status === "Action needed" && persona.can.sign ? () => setAccepting(d) : undefined}
            onAct={d.status === "Action needed" ? () => nav(d.agent.startsWith(sc.agents.find((a) => a.id === sc.primaryAgentId)!.name) ? "/qualify/connect" : "/runs") : undefined} />)}
        </ul>
      </Card>

      {fixes.length > 0 && (
        <Card title="Changes made to meet a condition" className="mb-6 scroll-mt-20" padded={false}>
          <div id="fixes" className="scroll-mt-20" />
          <p className="px-4 pt-3 text-[13px] text-text-3">When a decision comes with a condition, the agent's owner makes the change in the agent's own settings. Verilo never edits the agent. It finds the change here, links it to the condition, and re-tests it.</p>
          <ul className="mt-2">
            {fixes.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-3 border-t border-border px-4 py-3 text-[13px]">
                <span className="min-w-0 flex-1"><span className="block font-medium text-text">{d.fixChange!.what}</span>
                  <span className="block text-[12px] text-text-3">{d.agent} · found in {d.fixChange!.source} · {d.fixChange!.detected} · meets: {d.title === "Condition on approval" ? d.detail : d.title}</span></span>
                <ConditionTrack compact stage={stageOf(d)!} />
                <Button size="sm" onClick={() => nav(`/decisions?open=${d.id}`)}>See the condition</Button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <h2 id="watched" className="mb-3 scroll-mt-20 text-[16px]">What Verilo watches</h2>
      <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        {CATS.map((c) => {
          const list = sc.detectSources.filter((s) => s.category === c.key);
          if (!list.length) return null;
          return (
            <Card key={c.key} title={<span className="inline-flex items-center gap-2"><c.icon className="size-4" aria-hidden />{c.key}</span>}>
              <p className="mb-3 text-[13px] text-text-3">{c.blurb}</p>
              <ul className="divide-y divide-border">
                {list.map((s) => (
                  <li key={s.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-text">{s.name}</span>
                      <DecisionPill label={s.status} />
                    </div>
                    <p className="mt-1 text-[13px] text-text-2">{s.how}</p>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-text-3">
                      <span>Connected via {s.connectedVia}</span><span>Checks {s.frequency.toLowerCase()}</span><span>Last checked {checked[s.id] ?? s.lastChecked}</span>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>

      <Card title="What happens automatically when a change is found">
        <div className="grid grid-cols-1 gap-x-8 gap-y-3 md:grid-cols-2">
          {AUTOMATIONS.map((a, i) => (
            <div key={a.id} className="flex items-start justify-between gap-4 border-b border-border pb-3 md:[&:nth-last-child(-n+2)]:border-b-0">
              <div className="flex gap-3"><span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-brand-tint text-[12px] font-semibold text-brand-ink tnum">{i + 1}</span>
                <div><div className="text-[14px] font-medium text-text">{a.title}</div><div className="text-[13px] text-text-3">{a.body}</div></div></div>
              <Switch checked={auto[a.id]} onChange={(v) => setAuto({ ...auto, [a.id]: v })} disabled={!canEdit} label={<span className="sr-only">{a.title}</span>} />
            </div>
          ))}
        </div>
        <p className="mt-3 text-[12px] text-text-3">Verilo never changes a rule card or an agent on its own. It records, tests and tells you; people decide.</p>
      </Card>

      {accepting && <AcceptRisk d={accepting} onClose={() => setAccepting(null)} onSave={(x) => {
        addDecision({ id: `d_acc_${accepting.id}_${Date.now()}`, kind: "Risk acceptance", agent: accepting.agent.split(",")[0], title: `Accept: ${accepting.what}`, detail: x.why, owner: persona.name, approvedBy: persona.name,
          date: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }), due: x.until, status: "Active", changeId: accepting.id,
          enforcement: x.control ? { how: x.control, seen: "Verilo Live checks real decisions against it" } : undefined, ends: "On expiry the change comes back to Detect as Action needed, and the owner is told 14 and 3 days before." });
        setAccepting(null); toast({ tone: "success", title: "Risk accepted", body: `Shown as accepted in Detect until ${x.until}, then raised again. Logged in Decisions and the audit log.` });
      }} />}

      <Modal open={adding} onClose={() => setAdding(false)} title="Add a source to watch" width={560}>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {ADD.map((a) => (
            <button key={a.name} onClick={() => { setAdding(false); toast({ tone: "info", title: `${a.name}: access requested`, body: "An administrator approves read-only access, then Verilo starts watching." }); }}
              className="rounded-lg border border-border p-3 text-left hover:bg-bg-muted">
              <div className="flex items-center gap-2 text-[14px] font-medium text-text"><a.icon className="size-4 text-text-3" aria-hidden />{a.name}</div>
              <div className="mt-1 text-[12px] text-text-3">{a.body || `Publications from ${region.regulators}.`}</div>
            </button>
          ))}
        </div>
      </Modal>
    </>
  );
}

function AcceptRisk({ d, onClose, onSave }: { d: DetectedChange; onClose: () => void; onSave: (x: { why: string; until: string; control: string }) => void }) {
  const [why, setWhy] = useState("The deadline is fixed and the full test can't finish in time. Most of the risk is covered by the control below.");
  const [until, setUntil] = useState(sd("Dec 31, 2026"));
  const [control, setControl] = useState("Every high-risk case goes to a person before the agent acts.");
  const field = "mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-[13px]";
  return (
    <Modal open onClose={onClose} title="Accept the risk instead of testing first" width={560}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!why.trim() || !until.trim()} onClick={() => onSave({ why, until, control })}>Accept the risk</Button></>}>
      <div className="space-y-3 text-[13px]">
        <p className="text-text-2"><span className="font-medium text-text">{d.what}</span> · {d.agent}</p>
        <label className="block text-text-2">Why it's acceptable<textarea className={field} rows={3} value={why} onChange={(e) => setWhy(e.target.value)} /></label>
        <label className="block text-text-2">Control while the risk is open (your team puts it in place; Verilo Live checks it)<input className={field} value={control} onChange={(e) => setControl(e.target.value)} /></label>
        <label className="block text-text-2">Expires<input className={field} value={until} onChange={(e) => setUntil(e.target.value)} /></label>
        <p className="text-[12px] text-text-3">The change stays on this page, marked as accepted, so nobody loses sight of it. On expiry it comes back as Action needed. Testing keeps running on schedule in the meantime.</p>
      </div>
    </Modal>
  );
}

function ChangeRow({ d, source, open, onToggle, onAct, onAccept, settled, onSeeDecision }: { d: DetectedChange; source?: DetectSource; open: boolean; onToggle: () => void; onAct?: () => void; onAccept?: () => void; settled?: DecisionItem; onSeeDecision: () => void }) {
  const status = settled ? (settled.kind === "Risk acceptance" ? "Risk accepted" : "Decided") : d.status;
  return (
    <li className="border-b border-border last:border-b-0">
      <button onClick={onToggle} aria-expanded={open} className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left hover:bg-bg-subtle">
        <span className={cn("size-2 shrink-0 rounded-full", d.risk === "High" ? "bg-danger" : d.risk === "Medium" ? "bg-warning" : "bg-border-strong")} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-text">{d.what}</span>
          <span className="block text-[12px] text-text-3">{d.agent} · found by {source?.name ?? d.sourceId} · {d.detected}</span>
        </span>
        <StatusPill tone={d.risk === "High" ? "danger" : d.risk === "Medium" ? "warning" : "neutral"}>{d.risk} risk</StatusPill>
        <DecisionPill label={status} />
      </button>
      {open && (
        <div className="anim-fade grid grid-cols-1 gap-4 bg-bg-subtle px-4 pb-4 pt-1 text-[13px] md:grid-cols-[1fr_1fr_1.3fr]">
          <div><div className="text-[12px] text-text-3">Before</div><div className="text-text">{d.before}</div></div>
          <div><div className="text-[12px] text-text-3">After</div><div className="font-medium text-text">{d.after}</div></div>
          <div className="space-y-2">
            <div><div className="text-[12px] text-text-3">What Verilo did on its own</div><div className="text-text">{d.automatic}</div></div>
            <div><div className="text-[12px] text-text-3">What's needed from you</div><div className="text-text">{d.next}</div></div>
            {settled
              ? <div className="rounded-md border border-border bg-bg p-2.5"><div className="text-text">{settled.kind === "Risk acceptance" ? `Risk accepted by ${settled.approvedBy} until ${settled.due}.` : `Decided: ${settled.title}.`}</div>
                  {settled.enforcement && <div className="mt-0.5 text-[12px] text-text-3">Control: {settled.enforcement.how}</div>}
                  <Button size="sm" className="mt-2" onClick={onSeeDecision}>See in Decisions</Button></div>
              : <div className="flex flex-wrap gap-2">
                  {onAct && <Button size="sm" variant="primary" iconRight={ArrowRight} onClick={onAct}>Review and test the change</Button>}
                  {onAccept && <Button size="sm" onClick={onAccept}>Accept the risk instead</Button>}
                </div>}
          </div>
        </div>
      )}
    </li>
  );
}

