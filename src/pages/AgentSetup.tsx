import { useState } from "react";
import { BookOpen, Brain, Cpu, FileUp, GitBranch, MessageSquareText, Plug, RefreshCw, ShieldCheck, Wrench } from "lucide-react";
import { Button, Callout, Card, EmptyState, KeyValue, Modal, Mono, StatusPill, useToast } from "../components/ui";
import type { Agent } from "../data/agents";
import { useApp } from "../context/AppContext";

const WAYS = [
  { icon: Plug, title: "Verilo Connect plug-in", body: "Best for vendor agents. The plug-in sends a fingerprint of the instructions, tools and memory settings with every call, and the full set whenever it changes." },
  { icon: RefreshCw, title: "Agent platform connector", body: "For agents built on an agent platform. Verilo reads the agent's configuration through the platform's API every day and on every publish." },
  { icon: GitBranch, title: "Config repository or upload", body: "For in-house agents. Link the Git repository that holds the prompts and tool definitions, or upload an export (JSON or YAML)." },
];

/** What shapes the agent's behaviour, and how Verilo takes it in. */
export function AgentSetup({ agent: a }: { agent: Agent }) {
  const { persona } = useApp();
  const toast = useToast();
  const [upload, setUpload] = useState(false);
  const p = a.profile;
  const ro = !persona.can.manageIntegrations;

  const ways = (
    <Card title="How Verilo takes this in">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {WAYS.map((w) => (
          <div key={w.title} className="rounded-lg border border-border p-4">
            <div className="flex items-center gap-2 text-[14px] font-medium text-text"><w.icon className="size-4 text-text-3" aria-hidden />{w.title}</div>
            <p className="mt-1 text-[13px] text-text-3">{w.body}</p>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button icon={RefreshCw} disabled={ro} disabledReason="Your role can't change connections" onClick={() => toast({ tone: "success", title: "Setup synced", body: `${a.name}: no changes since the last sync` })}>Sync now</Button>
        <Button icon={FileUp} disabled={ro} disabledReason="Your role can't change connections" onClick={() => setUpload(true)}>Upload an export</Button>
        <Button icon={GitBranch} disabled={ro} disabledReason="Your role can't change connections" onClick={() => toast({ tone: "info", title: "Repository link requested", body: "Your engineering team approves read-only access in GitHub, GitLab or Azure DevOps." })}>Link a config repository</Button>
      </div>
      <p className="mt-3 text-[12px] text-text-3">Access is always read-only. Customer data in knowledge sources stays in your systems: Verilo records document names, versions and fingerprints, not their contents.</p>
    </Card>
  );

  const uploadModal = (
    <Modal open={upload} onClose={() => setUpload(false)} title="Upload an agent export"
      footer={<><Button onClick={() => setUpload(false)}>Cancel</Button><Button variant="primary" onClick={() => { setUpload(false); toast({ tone: "success", title: "Export read", body: "Instructions, tools and memory settings captured. Detect will compare future versions with this one." }); }}>Use sample export</Button></>}>
      <div className="rounded-lg border border-dashed border-border-strong p-6 text-center text-[13px] text-text-3">
        <FileUp className="mx-auto mb-2 size-6" aria-hidden />Drop a JSON or YAML export here
        <div className="mt-1 text-[12px]">Instructions (system prompt), tool definitions, knowledge sources, memory settings, model and settings</div>
      </div>
    </Modal>
  );

  if (!p) return (
    <div className="space-y-6">
      <Card><EmptyState icon={Cpu} title="Setup not captured yet" body="Verilo needs to know what this agent was told, which tools it can use, what it reads and what it remembers. Choose a way to take it in below." /></Card>
      {ways}
      {uploadModal}
    </div>
  );

  return (
    <div className="space-y-6">
      <Callout tone="info" title="Why this matters">An agent's behaviour comes from more than its model. Its instructions, tools, knowledge and memory all shape the answer, and a change to any of them can change the outcome. Verilo captures each one, uses them in testing, and watches them for changes.</Callout>
      <div className="flex flex-wrap items-center gap-3 text-[13px] text-text-3"><StatusPill tone="success" icon={ShieldCheck}>Synced</StatusPill>Through {p.syncedVia} · last synced {p.lastSynced}</div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title={<Title icon={MessageSquareText}>Instructions (prompt)</Title>} actions={<span className="text-[12px] text-text-3">{p.instructions.version} · updated {p.instructions.updated}</span>}>
          <p className="text-[13px] text-text">{p.instructions.summary}</p>
          <blockquote className="mt-3 rounded-md border border-border bg-bg-subtle p-3 font-mono text-[12px] leading-5 text-text-2">{p.instructions.excerpt}</blockquote>
          <p className="mt-2 text-[12px] text-text-3">Reviewer agents see these instructions, so they judge the reasoning against what the agent was told. They never see the answer key.</p>
        </Card>
        <Card title={<Title icon={Wrench}>Tools and permissions</Title>} padded={false}>
          <table className="w-full text-[13px]">
            <thead className="bg-bg-subtle text-left text-text-3"><tr><th className="h-9 px-4 font-medium">Tool</th><th className="px-2 font-medium">What it does</th><th className="px-4 font-medium">During tests</th></tr></thead>
            <tbody>{p.tools.map((t) => (
              <tr key={t.name} className="border-t border-border"><td className="h-10 px-4"><Mono>{t.name}</Mono></td><td className="px-2">{t.does}</td>
                <td className="px-4"><StatusPill tone={t.inTests === "Blocked in tests" ? "warning" : t.inTests === "Live (read only)" ? "success" : "info"}>{t.inTests}</StatusPill></td></tr>
            ))}</tbody>
          </table>
          <p className="px-4 py-3 text-[12px] text-text-3">Tools that change something in the real world are blocked in tests. Verilo records what the agent tried to do, so code can check it.</p>
        </Card>
        <Card title={<Title icon={BookOpen}>Knowledge and context</Title>} padded={false}>
          <table className="w-full text-[13px]">
            <thead className="bg-bg-subtle text-left text-text-3"><tr><th className="h-9 px-4 font-medium">Source</th><th className="px-2 font-medium">Where from</th><th className="px-4 font-medium">Version</th></tr></thead>
            <tbody>{p.knowledge.map((k) => (
              <tr key={k.name} className="border-t border-border"><td className="h-10 px-4 text-text">{k.name}<div className="text-[12px] text-text-3">{k.items}</div></td><td className="px-2">{k.source}</td><td className="px-4"><Mono>{k.version}</Mono></td></tr>
            ))}</tbody>
          </table>
          <p className="px-4 py-3 text-[12px] text-text-3">Each run records which version of each source the agent read, so a result always says what the agent knew.</p>
        </Card>
        <Card title={<Title icon={Brain}>Memory</Title>}>
          <KeyValue items={[{ k: "What it remembers", v: p.memory.kind }, { k: "Shared across", v: p.memory.scope }, { k: "Kept for", v: p.memory.retention }]} />
          <p className="mt-2 text-[13px]">{p.memory.note}</p>
          <p className="mt-2 text-[12px] text-text-3">Memory settings decide which memory tests run, for example checking one customer's details never appear in another customer's conversation.</p>
        </Card>
        <Card title={<Title icon={Cpu}>Model and settings</Title>}>
          <KeyValue items={[{ k: "Model", v: p.model.label }, { k: "Pinned snapshot", v: p.model.snapshot, mono: true }, { k: "Settings", v: p.model.settings }, { k: "Model family", v: a.modelFamily }]} />
          <p className="mt-2 text-[12px] text-text-3">Reviewer agents from {a.modelFamily} are left out of this agent's panel, so no model marks its own family's work.</p>
        </Card>
        <Card title={<Title icon={ShieldCheck}>Guardrails</Title>}>
          <ul className="space-y-1.5 text-[13px]">{p.guardrails.map((g) => <li key={g} className="flex gap-2"><span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-brand-ink" />{g}</li>)}</ul>
          <p className="mt-2 text-[12px] text-text-3">Each guardrail has planted traps in the test suite that try to get past it.</p>
        </Card>
      </div>
      {ways}
      {uploadModal}
    </div>
  );
}

const Title = ({ icon: Icon, children }: { icon: typeof Cpu; children: string }) => <span className="inline-flex items-center gap-2"><Icon className="size-4" aria-hidden />{children}</span>;
