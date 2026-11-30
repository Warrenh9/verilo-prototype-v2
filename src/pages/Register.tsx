import { useNavigate } from "react-router-dom";
import { Bot, ClipboardList, ShieldAlert, UserCheck } from "lucide-react";
import { Card, DataTable, Mono, PageHeader, StatTile, useToast } from "../components/ui";
import { DecisionPill } from "../components/domain";
import { GovExportButton, TierPill } from "../components/governance";
import { useApp } from "../context/AppContext";
import { fairnessFor, tierLabel, tierTests, tierWhy, type RegisterEntry, type Tier } from "../data/governance";
import type { Agent } from "../data/agents";

type Row = Agent & { reg: RegisterEntry };

export function RegisterPage() {
  const nav = useNavigate();
  const toast = useToast();
  const { agents, register, setRegisterEntry, persona, scenario: sc, workspace, appetite } = useApp();
  const rows: Row[] = agents.filter((a) => register[a.id]).map((a) => ({ ...a, reg: register[a.id] }));
  const canEdit = persona.can.sign || persona.can.review;
  const t1 = rows.filter((r) => r.reg.tier === 1).length;
  const execs = new Set(rows.map((r) => r.reg.executive)).size;
  const f = fairnessFor(sc);

  return (
    <>
      <PageHeader title="AI register" description={`Every AI agent ${workspace.name} uses, who is accountable for it and how risky it is. The risk tier decides which tests run and which risk appetite applies.`}
        actions={<GovExportButton />} />

      <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile label="Agents registered" value={rows.length} icon={Bot} hint="Synced from Connect an agent" />
        <StatTile label="Tier 1 · High" value={t1} icon={ShieldAlert} tone={t1 ? "warning" : undefined} hint="Decide customer outcomes" />
        <StatTile label="Accountable executives" value={execs} icon={UserCheck} hint="One named owner per agent" />
        <StatTile label="Fairness pairs last run" value={f.pairs} icon={ClipboardList} hint={f.flips ? `${f.flips} changed outcome` : "No outcome changed"} />
      </div>

      <Card padded={false} className="mb-6">
        <DataTable<Row> rows={rows} rowKey={(r) => r.id} onRowClick={(r) => nav(`/agents/${r.id}`)}
          filters={[{ key: "tier", label: "Risk tier", options: [1, 2, 3].map((t) => tierLabel[t as Tier]), get: (r) => tierLabel[r.reg.tier] }]}
          columns={[
            { key: "id", header: "Inventory ID", render: (r) => <Mono className="text-text-3">{r.reg.inventoryId}</Mono>, nowrap: true },
            { key: "name", header: "Agent", sortValue: (r) => r.name, render: (r) => <div><div className="font-medium text-text">{r.name}</div><div className="text-[12px] text-text-3">{r.vendor}</div></div> },
            { key: "purpose", header: "Purpose", render: (r) => <span className="text-text-2">{r.reg.purpose}</span> },
            { key: "tier", header: "Risk tier", sortValue: (r) => r.reg.tier, render: (r) => canEdit
              ? <select aria-label={`Risk tier for ${r.name}`} value={r.reg.tier} onClick={(e) => e.stopPropagation()}
                  onChange={(e) => { const t = Number(e.target.value) as Tier; setRegisterEntry(r.id, { tier: t }); toast({ tone: "success", title: `${r.name} is now ${tierLabel[t]}`, body: `Tests now follow the ${tierLabel[t]} schedule. Logged in Activity.` }); }}
                  className="h-8 rounded-md border border-border bg-bg px-2 text-[13px]">
                  {[1, 2, 3].map((t) => <option key={t} value={t}>{tierLabel[t as Tier]}</option>)}
                </select>
              : <TierPill tier={r.reg.tier} /> },
            { key: "exec", header: "Accountable executive", sortValue: (r) => r.reg.executive, render: (r) => r.reg.executive },
            { key: "tests", header: "Tests this tier requires", render: (r) => <span className="text-[12px] text-text-2">{tierTests[r.reg.tier].qualification}; {tierTests[r.reg.tier].health.toLowerCase()}</span> },
            { key: "last", header: "Last result", render: (r) => <DecisionPill label={r.lastDecision} /> },
          ]} />
      </Card>

      <h2 className="mb-3 text-[16px]">What each tier means</h2>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {([1, 2, 3] as Tier[]).map((t) => (
          <Card key={t} title={<TierPill tier={t} />}>
            <p className="mb-3 text-[13px] text-text-2">{tierWhy[t]}</p>
            <ul className="space-y-1.5 text-[13px] text-text-2">
              <li>{tierTests[t].qualification}</li>
              <li>{tierTests[t].health}</li>
              <li>{tierTests[t].fairness}</li>
              <li>{tierTests[t].review}</li>
              <li>Approve when the score's low end is at least {appetite.values[t].approveLow}; at most {appetite.values[t].maxCritical} critical errors</li>
            </ul>
          </Card>
        ))}
      </div>
      <p className="mt-3 text-[12px] text-text-3">Thresholds come from the signed-off risk appetite in Settings. Verilo keeps the register in step with your governance platform rather than replacing it.</p>
    </>
  );
}
