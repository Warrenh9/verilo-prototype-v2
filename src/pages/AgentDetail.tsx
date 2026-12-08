import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, ExternalLink, Play } from "lucide-react";
import { Button, Callout, Card, DataTable, EmptyState, KeyValue, Mono, PageHeader, StatusPill, Tabs } from "../components/ui";
import { ConnectionTest, DecisionPill, HealthDot, decisionTone, stepsForTools } from "../components/domain";
import type { AgentVersion } from "../data/agents";
import { RUN_CASES, type Run } from "../data/runs";
import { useApp } from "../context/AppContext";
import { useRuns } from "../hooks/useRuns";
import { sd } from "../lib/demoClock";
import { AgentSetup } from "./AgentSetup";
import { AgentRuleCards } from "./AgentRuleCards";
import { useRuleCardNames } from "./Agents";
import { ScoreHistory } from "../components/improve";
import { AppsTab } from "../components/testWorld";
import { AccessTab, SecuritySection } from "../components/security";
import { HandoffSection, LongConvoCard } from "../components/chains";
import { securityFor, secTotals } from "../data/security";

type Tab = "summary" | "apps" | "chain" | "security" | "access" | "setup" | "rules" | "versions" | "runs" | "connection" | "certification";

export function AgentDetailPage() {
  const { agentId } = useParams();
  const nav = useNavigate();
  const { persona, agents, certifiedV5, scenario: sc, mapping, region } = useApp();
  const runs = useRuns();
  const names = useRuleCardNames();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<Tab>((params.get("tab") as Tab) ?? "summary");
  const a = agents.find((x) => x.id === agentId);
  if (!a) return <EmptyState title="Agent not found" action={<Button onClick={() => nav("/register")}>Back to agents</Button>} />;
  const agentRuns = runs.filter((r) => r.agent === a.name);
  const pending = a.lastDecision === "Change pending";
  const v5 = certifiedV5 && a.id === "claimdesk";

  return (
    <>
      <Link to="/register" className="mb-3 inline-flex items-center gap-1 text-[13px] text-brand-ink hover:underline"><ArrowLeft className="size-4" />AI register</Link>
      <PageHeader title={a.name} description={`${a.useCase} · ${a.vendor}`}
        actions={<>
          <StatusPill tone={decisionTone(a.source)}>{a.source}</StatusPill>
          <DecisionPill label={a.lastDecision} />
          {pending && a.id === sc.primaryAgentId && <Button variant="primary" icon={Play} onClick={() => nav("/qualify/connect")} disabled={!persona.can.runQualification} disabledReason="Your role can't start a test">Start a test</Button>}
        </>} />
      <Tabs className="mb-6" value={tab} onChange={setTab} tabs={[
        { key: "summary", label: "Summary" }, { key: "apps", label: "Apps it uses" }, { key: "chain", label: "Works with" }, { key: "security", label: "Security tests" }, { key: "access", label: "Access" }, { key: "setup", label: "Agent setup" }, { key: "rules", label: "Rulebooks", count: (mapping[a.id] ?? []).length },
        { key: "versions", label: "Versions", count: a.versions.length },
        { key: "runs", label: "Runs", count: agentRuns.length }, { key: "connection", label: "Connection" }, { key: "certification", label: "Certification" },
      ]} />

      {tab === "summary" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {pending && <div className="lg:col-span-2"><Callout tone="warning" title={sc.change.headline}>{sc.change.summary}</Callout></div>}
          <Card title="Assurance">
            <KeyValue items={[
              { k: "Last decision", v: <DecisionPill label={a.lastDecision} /> },
              { k: "Last score", v: a.lastScore ?? "—" },
              ...(a.id === sc.primaryAgentId ? [{ k: "Security tests", v: (() => { const x = securityFor(sc.id); const t = secTotals(x); return <button className={x.failures.length ? "text-danger hover:underline" : "text-success hover:underline"} onClick={() => setTab("security")}>Resisted {t.resisted} of {t.tested}{x.failures.length ? ` · ${x.failures.length} to fix` : ""}</button>; })() }] : []),
              { k: "Tested against", v: (mapping[a.id] ?? []).length ? (mapping[a.id] ?? []).map((id) => names[id] ?? id).join(", ") : <button className="text-warning hover:underline" onClick={() => setTab("rules")}>No rulebook mapped</button> },
              { k: "Next test", v: a.nextTest },
              { k: "Business owner", v: a.owner },
            ]} />
          </Card>
          <Card title="Score over time" className="lg:col-span-2" actions={<button className="text-[12px] font-medium text-brand-ink hover:underline" onClick={() => setTab("runs")}>All runs</button>}>
            <ScoreHistory runs={agentRuns} />
            <p className="mt-2 text-[12px] text-text-3">Green points are re-tests after a fix your team made. Fixes to make are listed in To do.</p>
          </Card>
          <Card title="Agent">
            <KeyValue items={[
              { k: "Use case", v: a.useCase },
              { k: "Supplier", v: a.vendor },
              { k: "Model family", v: a.modelFamily },
              { k: "Pinned version", v: a.pinnedVersion, mono: true },
              { k: "Connection", v: a.connection },
            ]} />
            <p className="mt-3 text-[12px] text-text-3">Reviewer agents from {a.modelFamily} are excluded from this agent's panel.</p>
          </Card>
        </div>
      )}

      {tab === "apps" && <AppsTab agentName={a.name} />}
      {tab === "chain" && (a.id === sc.primaryAgentId ? <HandoffSection /> : <Card><EmptyState title="No hand-offs found yet" body="Verilo lists the other agents this one works with when it reads the agent's setup." /></Card>)}
      {tab === "security" && (a.id === sc.primaryAgentId ? <div className="space-y-6"><SecuritySection agentId={a.id} /><LongConvoCard /></div> : <Card><EmptyState title="Security tests run with the next full test" body="Prompt injection, impersonation and data leakage tests run inside the agent's test world." /></Card>)}
      {tab === "access" && (a.id === sc.primaryAgentId ? <AccessTab agentName={a.name} /> : <Card><EmptyState title="Access review runs with the next full test" body="Verilo reads the agent's permissions and compares them with what it did across the test cases." /></Card>)}
      {tab === "setup" && <AgentSetup agent={a} />}
      {tab === "rules" && <AgentRuleCards agent={a} />}

      {tab === "versions" && (
        <Card padded={false}>
          <DataTable<AgentVersion> rows={a.versions} rowKey={(v) => v.snapshot} columns={[
            { key: "label", header: "Version", render: (v) => <Mono>{v.label}</Mono> },
            { key: "model", header: "Model", render: (v) => v.model },
            { key: "snap", header: "Pinned snapshot", render: (v) => <Mono>{v.snapshot}</Mono> },
            { key: "status", header: "Status", render: (v) => <StatusPill tone={v.status === "Live" ? "success" : v.status === "Candidate" ? "info" : v.status === "Retiring" ? "warning" : "neutral"}>{v.status}</StatusPill> },
            { key: "note", header: "Note", render: (v) => <span className="text-text-3">{v.note ?? ""}</span> },
          ]} />
        </Card>
      )}

      {tab === "runs" && (
        <Card padded={false}>
          <DataTable<Run> rows={agentRuns} rowKey={(r) => r.id} empty={<EmptyState title="No runs yet" body="Runs appear here after the first test." />} columns={[
            { key: "id", header: "Run", render: (r) => <Mono>{r.id}</Mono> },
            { key: "type", header: "Type", render: (r) => `${r.type} · ${RUN_CASES[r.type].toLocaleString()}` },
            { key: "trigger", header: "Trigger", render: (r) => r.trigger },
            { key: "versions", header: "Versions", render: (r) => <Mono>{r.versions}</Mono> },
            { key: "date", header: "Started", render: (r) => r.started },
            { key: "decision", header: "Decision", render: (r) => r.decision && <DecisionPill label={r.decision} /> },
            { key: "score", header: "Score", align: "right", render: (r) => r.score ?? "—" },
          ]} />
        </Card>
      )}

      {tab === "connection" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1.4fr]">
          <Card title="Connection">
            <KeyValue items={[
              { k: "Method", v: a.connection },
              { k: "Health", v: <HealthDot health={a.connectionHealth} /> },
              { k: "Last successful call", v: a.lastCall },
              { k: "Pinned version", v: a.pinnedVersion, mono: true },
              { k: "Harness", v: "Side-effecting tools stubbed" },
              { k: "Data region", v: region.stored },
            ]} />
          </Card>
          <Card title="Test the connection"><ConnectionTest steps={a.profile && sc.id !== "tallowood" ? stepsForTools(a.profile.tools) : undefined} /></Card>
        </div>
      )}

      {tab === "certification" && (
        a.certification ? (
          <Card title="Vendor certification" highlight>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <StatusPill tone="brand">{a.certification.status} · {v5 ? "Model 5.0" : a.certification.version}</StatusPill>
              <span className="text-[13px] text-text-3">valid to {v5 ? sd("Nov 30, 2027") : a.certification.validTo}</span>
            </div>
            <p className="mb-4 max-w-2xl text-[13px]">
              {a.vendor} passed Verilo's locked standard suite for this kind of work on this version. This is independent assurance on a fixed suite, not a guarantee;
              each customer still qualifies the agent on its own signed rules.
            </p>
            <KeyValue items={[
              { k: "Certificate", v: a.id === "claimdesk" ? <Link to="/certificate" className="inline-flex items-center gap-1 text-brand-ink hover:underline">{v5 ? "verilo.au/cert/cobaltline-claimdesk-5-0" : a.certification.link}<ExternalLink className="size-3.5" /></Link> : <Mono>{a.certification.link}</Mono> },
              ...(a.id !== "claimdesk" ? [] : [{ k: "Model 5.0", v: v5 ? <StatusPill tone="brand">Certified · valid to {sd("Nov 30, 2027")}</StatusPill> : <StatusPill tone="info">Certification pending</StatusPill> },
              { k: "Model 4.1", v: sd("Certified · valid to Feb 15, 2027") }]),
            ]} />
          </Card>
        ) : <Card><EmptyState title="No vendor certification" body="Certification applies to agents supplied through Verilo Connect. Your own qualification results are under Runs." /></Card>
      )}
    </>
  );
}
