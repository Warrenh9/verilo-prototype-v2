import { useState } from "react";
import { KeyRound, Plus, ShieldCheck } from "lucide-react";
import { Avatar, Badge, Button, Card, KeyValue, PageHeader, StatusPill, Switch, Tabs, Timeline, useToast } from "../components/ui";
import { roleBlurb, roleIds, roleLabel, useApp } from "../context/AppContext";
import { personas } from "../data/personas";
import { standardsMapping } from "../data/evidence";
import { sd } from "../lib/demoClock";

type Tab = "members" | "reviewers" | "notify" | "sso" | "keys" | "webhooks" | "region" | "standards" | "audit";


export function SettingsPage() {
  const { persona, workspace, scenario: sc } = useApp();
  const domain = workspace.name.split(" ")[0].toLowerCase();
  const AUDIT = [
    { at: sd("12 Nov 2026, 12:21"), text: `Audit record ${sc.runMeta.evidencePack} sealed; copy sent to ${workspace.name}` },
    { at: sd("12 Nov 2026, 09:03"), text: `Qualification ${sc.runMeta.id} started by ${sc.people.policyOwner.name}` },
    ...sc.detected.map((d) => ({ at: d.detected, text: `Detected: ${d.what} (${d.agent})` })),
    { at: sd("14 Oct 2026, 11:05"), text: `API key vk_live_…8c21 created by ${sc.people.policyOwner.name}` },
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
        { key: "webhooks", label: "Webhooks" }, { key: "region", label: "Data region" }, { key: "standards", label: "Standards" }, { key: "audit", label: "Activity" },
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
            { k: "Last delivery", v: <StatusPill tone="success">200 OK · {sd("12 Nov 2026, 12:21")}</StatusPill> },
          ]} />
        </Card>
      )}

      {tab === "region" && (
        <Card title="Data region" highlight>
          <KeyValue items={[
            { k: "Region", v: <StatusPill tone="brand" icon={ShieldCheck}>Australia</StatusPill> },
            { k: "Cases, answers and evidence", v: "Stored and processed in Australia" },
            { k: "Reviewer-agent calls", v: "Routed through Australian endpoints" },
            { k: "Retention", v: "7 years (set to your record-keeping policy)" },
          ]} />
        </Card>
      )}

      {tab === "standards" && (
        <Card title="Standards mapping">
          <p className="mb-3 text-[13px]">Audit records include an illustrative mapping to these standards. Clause-level references are confirmed with your compliance team.</p>
          {standardsMapping.map((s) => (
            <div key={s.standard} className="flex items-center justify-between border-b border-border py-2.5 text-[13px] last:border-b-0">
              <span className="font-medium text-text">{s.standard}</span>
              <span className="text-text-3">{s.items.length} topics mapped</span>
            </div>
          ))}
        </Card>
      )}

      {tab === "audit" && <Card title="Workspace activity"><Timeline items={AUDIT.map((a) => ({ title: a.text, meta: a.at }))} /></Card>}
    </>
  );
}
