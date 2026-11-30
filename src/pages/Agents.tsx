import { Link, useNavigate } from "react-router-dom";
import { Bot, FileSearch, Link2, Plus, ScrollText } from "lucide-react";
import { Button, Card, DataTable, Mono, PageHeader, StatusPill } from "../components/ui";
import { DecisionPill, decisionTone } from "../components/domain";
import type { Agent } from "../data/agents";
import { useApp } from "../context/AppContext";
import { useQualify } from "../context/QualifyContext";

/** Rule cards in this workspace, including the walkthrough card. */
export function useRuleCardNames() {
  const { scenario: sc } = useApp();
  const { cards } = useQualify();
  const names: Record<string, string> = Object.fromEntries(sc.ruleLibrary.map((r) => [r.id, r.name]));
  for (const c of cards) if (c.origin === "loaded") names[c.card.id] = `${c.card.title} (from documents)`;
  return names;
}

export function AgentsPage() {
  const nav = useNavigate();
  const { persona, agents, certifiedV5, mapping, workspace } = useApp();
  const names = useRuleCardNames();
  const live = agents.filter((a) => !a.sandbox);
  const sandbox = agents.find((a) => a.sandbox);
  return (
    <>
      <PageHeader title="Connect an agent" description={`Every AI agent ${workspace.name} has put under independent assurance, what it was set up with, and which signed rules it is tested against.`}
        actions={<Button variant="primary" icon={Plus} onClick={() => nav("/integrations")} disabled={!persona.can.manageIntegrations} disabledReason="Your role can't connect agents">Connect a new agent</Button>} />

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">
        <Step n={1} icon={Link2} title="Connect it" body="Through the vendor's Verilo Connect plug-in, your agent platform, or an HTTPS or tool (MCP) endpoint. Real-world actions are blocked during tests." />
        <Step n={2} icon={FileSearch} title="Capture its setup" body="Verilo reads the agent's instructions, tools, knowledge and memory settings so the checkers know what it was told, and notices when any of them change." />
        <Step n={3} icon={ScrollText} title="Map it to rule cards" body="Choose the signed rule cards the agent must follow. One agent can be tested against several cards, and one card can cover several agents." />
      </div>

      <Card padded={false}>
        <DataTable<Agent> rows={live} rowKey={(a) => a.id} onRowClick={(a) => nav(`/agents/${a.id}`)}
          filters={[{ key: "source", label: "Source", options: ["Vendor-certified", "In-house", "Platform"], get: (a) => a.source }]}
          columns={[
            { key: "name", header: "Agent", sortValue: (a) => a.name, render: (a) => (
              <div className="py-1.5"><div className="font-medium text-text">{a.name}</div><div className="text-[12px] text-text-3">{a.vendor}</div></div>
            ) },
            { key: "source", header: "Source", nowrap: true, render: (a) => <span className="inline-flex flex-col items-start gap-0.5"><StatusPill tone={decisionTone(a.source)}>{a.source}</StatusPill>{a.id === "claimdesk" && <span className="text-[11px] text-text-3">{certifiedV5 ? "Model 5.0 certified" : "Model 4.1 certified"}</span>}</span> },
            { key: "model", header: "Model · pinned version", render: (a) => <div><div>{a.modelFamily}</div><Mono className="text-text-3">{a.pinnedVersion}</Mono></div> },
            { key: "setup", header: "Setup captured", nowrap: true, render: (a) => a.profile ? <StatusPill tone="success">Synced</StatusPill> : <StatusPill>Not yet</StatusPill> },
            { key: "cards", header: "Rule cards", render: (a) => { const ids = mapping[a.id] ?? []; return ids.length ? <span className="text-[13px]">{ids.map((id) => names[id] ?? id).join(", ")}</span> : <span className="text-warning">None mapped</span>; } },
            { key: "decision", header: "Last decision", nowrap: true, sortValue: (a) => a.lastDecision, render: (a) => <span className="inline-flex items-center gap-2"><DecisionPill label={a.lastDecision} />{a.lastScore !== undefined && <span className="text-text-3 tnum">{a.lastScore}</span>}</span> },
          ]} />
      </Card>
      {sandbox && (
        <p className="mt-3 flex items-center gap-2 text-[13px] text-text-3"><Bot className="size-4" aria-hidden />
          Not counted above: the <Link to={`/agents/${sandbox.id}`} className="text-brand-ink hover:underline">{sandbox.name}</Link>, an offline demo agent that runs in your browser.</p>
      )}
    </>
  );
}

function Step({ n, icon: Icon, title, body }: { n: number; icon: typeof Bot; title: string; body: string }) {
  return (
    <div className="rounded-lg border border-border bg-bg p-4">
      <div className="flex items-center gap-2 text-[14px] font-semibold text-text"><span className="flex size-6 items-center justify-center rounded-full bg-brand-tint text-[12px] text-brand-ink tnum">{n}</span><Icon className="size-4 text-text-3" aria-hidden />{title}</div>
      <p className="mt-1.5 text-[13px] text-text-3">{body}</p>
    </div>
  );
}
