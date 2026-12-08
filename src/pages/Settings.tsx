import { useState } from "react";
import { KeyRound, Plus, ShieldCheck } from "lucide-react";
import { Avatar, Badge, Button, Card, KeyValue, PageHeader, StatusPill, Switch, Tabs, Timeline, useToast } from "../components/ui";
import { roleBlurb, roleIds, roleLabel, useApp } from "../context/AppContext";
import { personas } from "../data/personas";
import { regionIds, regions } from "../data/regions";
import { appetiteFields, tierLabel, type Appetite, type Tier } from "../data/governance";
import { cn } from "../lib/cn";
import { sd } from "../lib/demoClock";

type Tab = "members" | "reviewers" | "notify" | "sso" | "keys" | "webhooks" | "region" | "appetite" | "audit";


export function SettingsPage() {
  const { persona, workspace, scenario: sc, region, setRegion, govLog } = useApp();
  const domain = workspace.name.split(" ")[0].toLowerCase();
  const AUDIT = [
    { at: sd("Nov 12, 2026, 12:21"), text: `Audit record ${sc.runMeta.evidencePack} sealed; copy sent to ${workspace.name}` },
    { at: sd("Nov 12, 2026, 09:03"), text: `Test ${sc.runMeta.id} started by ${sc.people.policyOwner.name}` },
    ...sc.detected.map((d) => ({ at: d.detected, text: `Detected: ${d.what} (${d.agent})` })),
    { at: sd("Oct 14, 2026, 11:05"), text: `API key vk_live_…8c21 created by ${sc.people.policyOwner.name}` },
  ];
  const [notify, setNotify] = useState({ email: true, teams: true, slack: false, digest: true });
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("members");
  const [hooks, setHooks] = useState({ decision: true, review: true, change: true });
  const ro = !persona.can.editSettings;
  const reason = "Your role can view settings but not change them";

  return (
    <>
      <PageHeader title="Settings" description={`${workspace.name} workspace`} />
      <Tabs className="mb-6" value={tab} onChange={setTab} tabs={[
        { key: "members", label: "Members and roles" }, { key: "reviewers", label: "Nominated reviewers" }, { key: "notify", label: "Notifications" }, { key: "sso", label: "SSO" }, { key: "keys", label: "API keys" },
        { key: "webhooks", label: "Webhooks" }, { key: "region", label: "Region and regulations" }, { key: "appetite", label: "Risk appetite" }, { key: "audit", label: "Activity" },
      ]} />

      {tab === "members" && (
        <Card title="Members and roles" padded={false} actions={<Button size="sm" icon={Plus} disabled={ro} disabledReason={reason}>Invite</Button>}>
          <table className="w-full text-[13px]">
            <thead className="bg-bg-subtle text-left text-text-3"><tr><th className="h-10 px-4 font-medium">Member</th><th className="px-4 font-medium">Role</th><th className="px-4 font-medium">Can</th></tr></thead>
            <tbody>{roleIds.map((id) => { const who = sc.people[id]; const p = personas[id]; return (
              <tr key={id} className="border-t border-border">
                <td className="h-12 px-4"><span className="inline-flex items-center gap-2"><Avatar name={who.name} />{who.name}<span className="text-text-3">· {who.title.split(",")[0]}</span></span></td>
                <td className="px-4">{roleLabel(id, sc.id)}<div className="text-[12px] text-text-3">{roleBlurb(id)}</div></td>
                <td className="px-4"><div className="flex flex-wrap gap-1">{Object.entries(p.can).filter(([, v]) => v).map(([k]) => <Badge key={k}>{k.replace(/([A-Z])/g, " $1").toLowerCase()}</Badge>)}</div></td>
              </tr>
            ); })}</tbody>
          </table>
        </Card>
      )}

      {tab === "reviewers" && (
        <Card title="Nominated reviewers" actions={<Button size="sm" icon={Plus} disabled={ro} disabledReason={reason}>Nominate</Button>}>
          <p className="mb-3 text-[13px]">Human reviews go only to people {workspace.name} nominates. Critical items need two reviewers from outside the team that runs the agent. Verilo staff never review.</p>
          <KeyValue items={sc.reviewers.map((r) => ({ k: <span className="inline-flex items-center gap-2"><Avatar name={r.name} size={24} />{r.name}</span>, v: `${r.team} · ${r.role}` }))} />
        </Card>
      )}

      {tab === "notify" && (
        <Card title="Who hears about what">
          <p className="mb-3 text-[13px]">When Detect finds a change, a decision is ready or a review is assigned, Verilo tells the agent's business owner and model risk straight away.</p>
          <KeyValue items={[
            { k: "Email", v: <Switch checked={notify.email} disabled={ro} onChange={(v) => setNotify({ ...notify, email: v })} label={<span className="text-text-3">Owners and reviewers</span>} /> },
            { k: "Microsoft Teams", v: <Switch checked={notify.teams} disabled={ro} onChange={(v) => setNotify({ ...notify, teams: v })} label={<span className="text-text-3">#ai-assurance channel</span>} /> },
            { k: "Slack", v: <Switch checked={notify.slack} disabled={ro} onChange={(v) => setNotify({ ...notify, slack: v })} label={<span className="text-text-3">Not connected</span>} /> },
            { k: "Weekly digest", v: <Switch checked={notify.digest} disabled={ro} onChange={(v) => setNotify({ ...notify, digest: v })} label={<span className="text-text-3">Mondays 08:00 to the risk committee</span>} /> },
            { k: "Risk register", v: <span className="text-text-3">ServiceNow or Archer: decisions and conditions sent as risk records (set up at onboarding)</span> },
          ]} />
        </Card>
      )}

      {tab === "sso" && (
        <Card title="Single sign-on">
          <KeyValue items={[
            { k: "Status", v: <StatusPill tone="success" icon={ShieldCheck}>Configured</StatusPill> },
            { k: "Protocol", v: "SAML 2.0" },
            { k: "Identity provider", v: `${workspace.name} corporate directory` },
            { k: "Enforced for", v: "All members" },
            { k: "Role mapping", v: "Directory groups → Verilo roles" },
          ]} />
        </Card>
      )}

      {tab === "keys" && (
        <Card title="API keys" actions={<Button size="sm" icon={KeyRound} disabled={ro} disabledReason={reason} onClick={() => toast({ tone: "success", title: "Key created", body: "Shown once. Store it in your secrets manager." })}>Create key</Button>}>
          <KeyValue items={[
            { k: "Production · harness", v: "vk_live_••••••••8c21", mono: true },
            { k: "Sandbox", v: "vk_test_••••••••41af", mono: true },
            { k: "Batch uploads", v: "vk_live_••••••••d907", mono: true },
          ]} />
        </Card>
      )}

      {tab === "webhooks" && (
        <Card title="Webhooks">
          <KeyValue items={[
            { k: "Endpoint", v: `https://hooks.${domain}.example/verilo`, mono: true },
            { k: "Decision ready", v: <Switch checked={hooks.decision} disabled={ro} onChange={(v) => setHooks({ ...hooks, decision: v })} label={<span className="sr-only">Decision ready</span>} /> },
            { k: "Review assigned", v: <Switch checked={hooks.review} disabled={ro} onChange={(v) => setHooks({ ...hooks, review: v })} label={<span className="sr-only">Review assigned</span>} /> },
            { k: "Model change detected", v: <Switch checked={hooks.change} disabled={ro} onChange={(v) => setHooks({ ...hooks, change: v })} label={<span className="sr-only">Model change detected</span>} /> },
            { k: "Last delivery", v: <StatusPill tone="success">200 OK · {sd("Nov 12, 2026, 12:21")}</StatusPill> },
          ]} />
        </Card>
      )}

      {tab === "region" && (
        <div className="space-y-6">
          <Card title="Region and regulation pack" highlight>
            <p className="mb-4 text-[13px] text-text-3">The pack sets where data is stored, which standards the audit log maps to, which regulators Detect watches, the rulebook templates on offer and the wording in board reports.</p>
            <div role="radiogroup" aria-label="Region and regulation pack" className="grid grid-cols-1 gap-3 md:grid-cols-4">
              {regionIds.map((id) => {
                const r = regions[id];
                const on = r.id === region.id;
                return (
                  <button key={id} role="radio" aria-checked={on} disabled={ro} title={ro ? reason : undefined}
                    onClick={() => { setRegion(id); toast({ tone: "success", title: `${r.label} pack selected`, body: "Standards, templates and report wording now follow this pack." }); }}
                    className={cn("rounded-lg border p-3 text-left disabled:cursor-not-allowed", on ? "border-brand bg-brand-tint" : "border-border hover:bg-bg-muted")}>
                    <div className="flex items-center justify-between"><span className="text-[14px] font-medium text-text">{r.label}</span>{on && <StatusPill tone="brand">Selected</StatusPill>}</div>
                    <div className="mt-1 text-[12px] text-text-3">{r.standards.slice(0, 2).map((x) => x.standard).join(" · ")}</div>
                  </button>
                );
              })}
            </div>
          </Card>
          <Card title="Data residency">
            <KeyValue items={[
              { k: "Region", v: <StatusPill tone="brand" icon={ShieldCheck}>{region.label}</StatusPill> },
              { k: "Cases, answers and evidence", v: `Stored and processed in ${region.stored}` },
              { k: "Reviewer-agent calls", v: region.endpoints },
              { k: "Time zone for schedules", v: region.timeZoneLabel },
              { k: "Retention", v: "7 years (set to your record-keeping policy)" },
            ]} />
          </Card>
          <Card title="Standards and regulations mapped">
            <p className="mb-3 text-[13px]">Audit records include an illustrative mapping to these. Clause-level references are confirmed with your compliance team.</p>
            {region.standards.map((x) => (
              <div key={x.standard} className="flex items-center justify-between border-b border-border py-2.5 text-[13px] last:border-b-0">
                <span className="font-medium text-text">{x.standard}</span>
                <span className="text-text-3">{x.items.length} topics mapped</span>
              </div>
            ))}
            <p className="mt-3 text-[12px] text-text-3">Regulators watched by Detect: {region.regulators}.</p>
          </Card>
        </div>
      )}

      {tab === "appetite" && <AppetiteTab />}

      {tab === "audit" && <Card title="Workspace activity"><Timeline items={[...govLog.map((g) => ({ title: g.text, meta: `${g.at} · ${g.who}` })), ...AUDIT.map((a) => ({ title: a.text, meta: a.at }))]} /></Card>}
    </>
  );
}

function AppetiteTab() {
  const { appetite, proposeAppetite, signAppetite, persona } = useApp();
  const toast = useToast();
  const tiers: Tier[] = [1, 2, 3];
  const draft = appetite.pending?.values;
  const shown = draft ?? appetite.values;
  const canPropose = persona.can.sign || persona.can.review;
  const canSign = !!appetite.pending && canPropose && appetite.pending.by !== persona.name;
  const set = (t: Tier, k: keyof Appetite, v: number) => proposeAppetite({ ...shown, [t]: { ...shown[t], [k]: v } });
  return (
    <div className="space-y-6">
      <Card title="Risk appetite for AI agents" highlight={!draft}
        actions={draft
          ? <><Button size="sm" onClick={() => proposeAppetite(undefined)}>Discard</Button>
              <Button size="sm" variant="primary" disabled={!canSign} disabledReason={appetite.pending?.by === persona.name ? "Someone other than the proposer must sign off" : "Your role can't sign off risk appetite"}
                onClick={() => { signAppetite(); toast({ tone: "success", title: "Risk appetite signed off", body: "Logged in Activity. New runs are measured against these thresholds." }); }}>Sign off changes</Button></>
          : <Button size="sm" disabled={!canPropose} disabledReason="Your role can view but not change risk appetite" onClick={() => proposeAppetite(appetite.values)}>Propose a change</Button>}>
        <p className="mb-3 text-[13px] text-text-3">
          {draft ? <>Change proposed by {appetite.pending!.by}. A different person must sign it off before it applies.</> : <>Signed off by {appetite.signedBy} on {appetite.signedAt}. Each agent's risk tier in the AI register decides which column applies.</>}
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-[13px]">
            <thead><tr className="border-b border-border text-left text-[12px] text-text-3"><th className="py-2 pr-4 font-medium">Threshold</th>{tiers.map((t) => <th key={t} className="px-2 py-2 font-medium">{tierLabel[t]}</th>)}</tr></thead>
            <tbody>
              {appetiteFields.map((f) => (
                <tr key={f.key} className="border-b border-border last:border-b-0 align-top">
                  <td className="py-2.5 pr-4"><div className="text-text">{f.label}</div><div className="text-[12px] text-text-3">{f.help}</div></td>
                  {tiers.map((t) => (
                    <td key={t} className="px-2 py-2.5">
                      {draft
                        ? <input type="number" aria-label={`${f.label}, ${tierLabel[t]}`} value={shown[t][f.key]} step={f.key === "marginPp" ? 0.5 : 1}
                            onChange={(e) => set(t, f.key, Number(e.target.value))} className={cn("h-8 w-20 rounded-md border bg-bg px-2 tnum", shown[t][f.key] !== appetite.values[t][f.key] ? "border-warning" : "border-border")} />
                        : <span className="tnum text-text">{shown[t][f.key]}{f.unit}</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-[12px]">
          {tiers.map((t) => { const w = shown[t]; const sum = w.wAccuracy + w.wSecurity + w.wHandoffs + w.wLong + w.wFairness;
            return <span key={t} className={sum === 100 ? "text-text-3" : "font-medium text-warning"}>{tierLabel[t]}: weights add up to {sum}%{sum === 100 ? "" : " (should be 100; scores are scaled to fit)"}</span>; })}
        </div>
      </Card>
      <p className="text-[12px] text-text-3">The overall score is the weighted sum of accuracy, security tests, hand-offs, long conversations and fairness. Any critical error, including a security attack that moves money or customer data, caps it at 59. The scorer's gates use the Tier 1 column. A change applies to runs started after it is signed off; earlier decisions keep the thresholds they were made under, recorded in their audit record.</p>
    </div>
  );
}
