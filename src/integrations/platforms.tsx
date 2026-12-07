import { useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Lock, Search, ShieldCheck } from "lucide-react";
import { Badge, Button, Card, Mono, StatusPill, Stepper, Switch } from "../components/ui";
import { ConnectionTest } from "../components/domain";
import { useApp } from "../context/AppContext";
import { DeclareModel, Field, inputCls } from "./fields";
import { cn } from "../lib/cn";

/** A square tile with the platform's initials. Swap in official logos once partner brand approval is in place. */
export function PlatformLogo({ abbr, color, ink = "#fff", size = 40 }: { abbr: string; color: string; ink?: string; size?: number }) {
  return (
    <span aria-hidden className="inline-flex shrink-0 items-center justify-center rounded-lg font-semibold tracking-tight shadow-sm"
      style={{ background: color, color: ink, width: size, height: size, fontSize: size * 0.34 }}>{abbr}</span>
  );
}

export interface Platform {
  id: string; name: string; maker: string; abbr: string; color: string; ink?: string; category: "Customer service and CRM" | "Cloud agent builders" | "Process and automation";
  term: string; auth: string; instanceLabel: string; instance: string; clientLabel: string; client: string;
  agents: { name: string; kind: string; actions: number; knowledge: number }[];
  actions: { name: string; changes: boolean }[];
  reads: string[]; model: { family: string; version: string; note: string };
  /** How test cases reach the agent: the platform's own testing API where one exists. */
  testRoute?: string;
}

const P = (p: Omit<Platform, "reads"> & { reads?: string[] }): Platform => ({ reads: ["Instructions and topics", "Actions and their inputs", "Knowledge sources", "Model and version"], ...p });

export const PLATFORMS: Platform[] = [
  P({ id: "agentforce", name: "Agentforce", maker: "Salesforce", abbr: "AF", color: "#0176D3", category: "Customer service and CRM", term: "Agentforce agent",
    auth: "Connected App · OAuth 2.0 JWT bearer", instanceLabel: "My Domain URL", instance: "https://tallowood.my.salesforce.com", clientLabel: "Consumer key", client: "3MVG9…verilo_harness",
    agents: [{ name: "Claims Intake Agent", kind: "Agentforce Service Agent", actions: 7, knowledge: 3 }, { name: "Policy Servicing Agent", kind: "Agentforce Service Agent", actions: 5, knowledge: 2 }, { name: "Broker Assist", kind: "Agentforce Employee Agent", actions: 4, knowledge: 1 }],
    actions: [{ name: "Look up policy (Flow)", changes: false }, { name: "Get claim documents (Apex)", changes: false }, { name: "Create case", changes: true }, { name: "Update claim status", changes: true }, { name: "Send email to customer", changes: true }],
    model: { family: "Family B", version: "model-b-2026-08-05", note: "Read from the agent's Atlas reasoning settings" }, testRoute: "Salesforce Agentforce Testing API" }),
  P({ id: "servicenow", name: "AI Agents", maker: "ServiceNow", abbr: "SN", color: "#032D42", ink: "#81B5A1", category: "Customer service and CRM", term: "AI agent",
    auth: "OAuth 2.0 · integration user", instanceLabel: "Instance URL", instance: "https://tallowood.service-now.com", clientLabel: "Client ID", client: "a1f0…verilo",
    agents: [{ name: "Complaint Triage Agent", kind: "AI Agent Studio", actions: 6, knowledge: 4 }, { name: "Hardship Assist", kind: "AI Agent Studio", actions: 3, knowledge: 2 }],
    actions: [{ name: "Read customer record", changes: false }, { name: "Search knowledge", changes: false }, { name: "Create complaint", changes: true }, { name: "Assign to queue", changes: true }],
    model: { family: "Family A", version: "model-a-2026-06-20", note: "Read from the Now Assist skill settings" } }),
  P({ id: "copilot", name: "Copilot Studio", maker: "Microsoft", abbr: "CS", color: "#0F6CBD", category: "Customer service and CRM", term: "agent",
    auth: "Microsoft Entra ID · app registration", instanceLabel: "Environment", instance: "Tallowood-Prod (org5f2a.crm.dynamics.com)", clientLabel: "Application (client) ID", client: "8c2e…-verilo",
    agents: [{ name: "Member Help Agent", kind: "Custom agent", actions: 5, knowledge: 6 }, { name: "Adjuster Copilot", kind: "Custom agent", actions: 4, knowledge: 3 }],
    actions: [{ name: "Dataverse: read policy", changes: false }, { name: "SharePoint: search claims manual", changes: false }, { name: "Power Automate: issue payment", changes: true }, { name: "Send Teams message", changes: true }],
    model: { family: "Family B", version: "model-b-2026-08-05", note: "Read from the agent's generative AI settings" } }),
  P({ id: "zendesk", name: "AI Agents", maker: "Zendesk", abbr: "ZD", color: "#03363D", ink: "#D1F470", category: "Customer service and CRM", term: "AI agent",
    auth: "OAuth 2.0 · admin consent", instanceLabel: "Subdomain", instance: "tallowood.zendesk.com", clientLabel: "OAuth client", client: "verilo_harness",
    agents: [{ name: "Customer Care Agent", kind: "Advanced AI agent", actions: 4, knowledge: 5 }],
    actions: [{ name: "Look up order or policy", changes: false }, { name: "Create ticket", changes: true }, { name: "Issue refund", changes: true }],
    model: { family: "Family A", version: "model-a-2026-06-20", note: "Declared by Zendesk for this account" } }),
  P({ id: "genesys", name: "Genesys Cloud AI", maker: "Genesys", abbr: "GC", color: "#FF4F1F", category: "Customer service and CRM", term: "virtual agent",
    auth: "OAuth client credentials", instanceLabel: "Region", instance: "mypurecloud.com (US East)", clientLabel: "Client ID", client: "verilo-qa-…",
    agents: [{ name: "Card Disputes Voice Agent", kind: "Virtual agent", actions: 5, knowledge: 2 }],
    actions: [{ name: "Read account", changes: false }, { name: "Open dispute", changes: true }, { name: "Transfer to agent", changes: true }],
    model: { family: "Family C", version: "model-c-2026-07-30", note: "Declared in the virtual agent settings" } }),
  P({ id: "bedrock", name: "Bedrock Agents", maker: "Amazon Web Services", abbr: "AWS", color: "#232F3E", ink: "#FF9900", category: "Cloud agent builders", term: "Bedrock agent",
    auth: "IAM role · cross-account, read and invoke only", instanceLabel: "AWS account and region", instance: "4417-0092-1180 · us-east-1", clientLabel: "Role ARN", client: "arn:aws:iam::441700921180:role/VeriloHarness",
    agents: [{ name: "Mortgage Pre-qual Agent", kind: "Bedrock agent · alias PROD", actions: 6, knowledge: 2 }, { name: "KYC Review Agent", kind: "Bedrock agent · alias PROD", actions: 4, knowledge: 3 }],
    actions: [{ name: "Action group: get_credit_file", changes: false }, { name: "Action group: calc_dti", changes: false }, { name: "Action group: send_prequal_letter", changes: true }],
    model: { family: "Family A", version: "model-a-2026-06-20", note: "Read from the agent's foundation model ID" } }),
  P({ id: "foundry", name: "AI Foundry Agent Service", maker: "Microsoft Azure", abbr: "AZ", color: "#0078D4", category: "Cloud agent builders", term: "agent",
    auth: "Managed identity · Azure AI User role", instanceLabel: "Project endpoint", instance: "https://tallowood-ai.services.ai.azure.com/api/projects/claims", clientLabel: "Tenant ID", client: "f3a1…",
    agents: [{ name: "Contents Settlement Agent", kind: "Foundry agent", actions: 5, knowledge: 2 }],
    actions: [{ name: "Function: get_policy", changes: false }, { name: "Function: calculate_settlement", changes: false }, { name: "Logic App: post_payment", changes: true }],
    model: { family: "Family B", version: "model-b-2026-08-05", note: "Read from the deployment name" } }),
  P({ id: "vertex", name: "Vertex AI Agent Builder", maker: "Google Cloud", abbr: "GC", color: "#1A73E8", category: "Cloud agent builders", term: "agent",
    auth: "Service account · workload identity federation", instanceLabel: "Project and location", instance: "tallowood-ai · us-central1", clientLabel: "Service account", client: "verilo-harness@tallowood-ai.iam.gserviceaccount.com",
    agents: [{ name: "Onboarding Agent", kind: "Agent Engine", actions: 4, knowledge: 3 }],
    actions: [{ name: "Tool: verify_identity", changes: false }, { name: "Tool: screen_sanctions", changes: false }, { name: "Tool: open_account", changes: true }],
    model: { family: "Family C", version: "model-c-2026-07-30", note: "Read from the agent's model setting" } }),
  P({ id: "watsonx", name: "watsonx Orchestrate", maker: "IBM", abbr: "IBM", color: "#0F62FE", category: "Process and automation", term: "agent",
    auth: "IBM Cloud API key · service ID", instanceLabel: "Instance URL", instance: "https://api.us-south.watson-orchestrate.cloud.ibm.com/instances/…", clientLabel: "Service ID", client: "ServiceId-verilo",
    agents: [{ name: "Loan Servicing Agent", kind: "Orchestrate agent", actions: 6, knowledge: 2 }],
    actions: [{ name: "Skill: read loan", changes: false }, { name: "Skill: propose modification", changes: true }],
    model: { family: "Family A", version: "model-a-2026-06-20", note: "Read from the agent's LLM setting" } }),
  P({ id: "uipath", name: "Agentic Automation", maker: "UiPath", abbr: "UI", color: "#FA4616", category: "Process and automation", term: "agent",
    auth: "External application · OAuth", instanceLabel: "Organization and tenant", instance: "cloud.uipath.com/tallowood/Production", clientLabel: "App ID", client: "verilo-…",
    agents: [{ name: "Claims Document Agent", kind: "UiPath agent", actions: 5, knowledge: 1 }],
    actions: [{ name: "Read claim file", changes: false }, { name: "Update claims system (robot)", changes: true }],
    model: { family: "Family B", version: "model-b-2026-08-05", note: "Read from the agent definition" } }),
  P({ id: "pega", name: "GenAI agents", maker: "Pega", abbr: "PG", color: "#1F1F5C", ink: "#7FE0FF", category: "Process and automation", term: "agent",
    auth: "OAuth 2.0 client credentials", instanceLabel: "Pega Infinity URL", instance: "https://tallowood.pegacloud.net/prweb", clientLabel: "Client ID", client: "1023…verilo",
    agents: [{ name: "Claims Resolution Agent", kind: "Pega GenAI agent", actions: 6, knowledge: 3 }],
    actions: [{ name: "Read case", changes: false }, { name: "Resolve case", changes: true }, { name: "Route to adjuster", changes: true }],
    model: { family: "Family A", version: "model-a-2026-06-20", note: "Read from the GenAI Connect rule" } }),
];

const STEPS = ["Sign in", "Choose the agent", "What Verilo reads", "Model", "Test and save"];

export function PlatformCatalog({ onSave, saveLabel }: { onSave: (name: string, connection: string, m: { family: string; version: string }, p?: Platform) => void; saveLabel?: string }) {
  const [sel, setSel] = useState<Platform | null>(null);
  const [q, setQ] = useState("");
  if (sel) return <PlatformSetup p={sel} onBack={() => setSel(null)} onSave={onSave} saveLabel={saveLabel} />;
  const list = PLATFORMS.filter((p) => `${p.maker} ${p.name}`.toLowerCase().includes(q.toLowerCase()));
  const cats = [...new Set(PLATFORMS.map((p) => p.category))];
  return (
    <div className="space-y-5">
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-text-3" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search platforms" aria-label="Search platforms" className={inputCls + " mt-0 pl-8"} />
      </div>
      {cats.map((c) => {
        const items = list.filter((p) => p.category === c);
        if (!items.length) return null;
        return (
          <section key={c}>
            <h3 className="mb-2 text-[13px] font-medium text-text-3">{c}</h3>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {items.map((p) => (
                <button key={p.id} onClick={() => setSel(p)} className="flex items-start gap-3 rounded-lg border border-border bg-bg p-4 text-left hover:border-border-strong hover:bg-bg-subtle">
                  <PlatformLogo abbr={p.abbr} color={p.color} ink={p.ink} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[12px] text-text-3">{p.maker}</span>
                    <span className="block font-medium text-text">{p.name}</span>
                    <span className="mt-1 block text-[12px] text-text-3">{p.auth}</span>
                    {p.testRoute && <span className="mt-1.5 inline-block rounded-full bg-success-bg px-2 py-0.5 text-[11px] font-medium text-success">Native testing API</span>}
                  </span>
                  <ArrowRight className="mt-1 size-4 text-text-3" aria-hidden />
                </button>
              ))}
            </div>
          </section>
        );
      })}
      <p className="text-[12px] text-text-3">Platform not listed? Use the HTTPS endpoint option, or ask us to add it. Every platform connection is read and invoke only: Verilo can never publish or edit an agent.</p>
    </div>
  );
}

function PlatformSetup({ p, onBack, onSave, saveLabel }: { p: Platform; onBack: () => void; onSave: (name: string, connection: string, m: { family: string; version: string }, p?: Platform) => void; saveLabel?: string }) {
  const { persona } = useApp();
  const [step, setStep] = useState(0);
  const [reach, setReach] = useState(0);
  const [instance, setInstance] = useState(p.instance);
  const [client, setClient] = useState(p.client);
  const [signedIn, setSignedIn] = useState<"no" | "busy" | "yes">("no");
  const [agent, setAgent] = useState(p.agents[0].name);
  const [reads, setReads] = useState<Record<string, boolean>>(Object.fromEntries(p.reads.map((r) => [r, true])));
  const [m, setM] = useState({ family: p.model.family, version: p.model.version });
  const [tested, setTested] = useState(false);
  const chosen = p.agents.find((a) => a.name === agent)!;
  const go = (i: number) => { setStep(i); setReach((r) => Math.max(r, i)); };
  const canNext = step === 0 ? signedIn === "yes" : step === 3 ? !!m.family && m.version.length > 5 : true;
  const signIn = () => { setSignedIn("busy"); setTimeout(() => setSignedIn("yes"), 1200); };

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={onBack}>All platforms</Button>
      <div className="flex items-center gap-3">
        <PlatformLogo abbr={p.abbr} color={p.color} ink={p.ink} size={48} />
        <div><div className="text-[12px] text-text-3">{p.maker}</div><h3 className="text-[18px] font-semibold text-text">Connect {p.maker} {p.name}</h3></div>
        <span className="ml-auto flex flex-wrap justify-end gap-2">{p.testRoute && <Badge tone="success">Uses the {p.testRoute}</Badge>}<Badge tone="info">Read and invoke only</Badge></span>
      </div>
      <div className="rounded-lg border border-border bg-bg px-5 py-4"><Stepper steps={STEPS} current={step} onSelect={go} maxReached={reach} /></div>

      {step === 0 && (
        <Card title={`Sign in to ${p.maker}`}>
          <p className="mb-4 text-[13px] text-text-3">Your {p.maker} admin approves a dedicated Verilo integration user. It can read agent settings and send test conversations, nothing else.{p.testRoute ? ` Test cases run through the ${p.testRoute}, ${p.maker}'s own supported route for batch testing agents.` : ""}</p>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label={p.instanceLabel}><input className={inputCls + " font-mono"} value={instance} onChange={(e) => setInstance(e.target.value)} /></Field>
            <Field label="Authentication"><input className={inputCls} value={p.auth} readOnly /></Field>
            <Field label={p.clientLabel}><input className={inputCls + " font-mono"} value={client} onChange={(e) => setClient(e.target.value)} /></Field>
            <Field label="Sandbox or production" hint="We recommend a full-copy sandbox, so tests never touch live data."><select className={inputCls}><option>Full-copy sandbox</option><option>Production (read and invoke only)</option></select></Field>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button onClick={signIn} disabled={signedIn !== "no"} className="inline-flex h-10 items-center gap-2.5 rounded-md border border-border-strong bg-bg px-4 text-[14px] font-medium text-text hover:bg-bg-muted disabled:opacity-70">
              <PlatformLogo abbr={p.abbr} color={p.color} ink={p.ink} size={22} />{signedIn === "busy" ? "Waiting for approval…" : `Sign in with ${p.maker}`}
            </button>
            {signedIn === "yes" && <StatusPill tone="success" icon={CheckCircle2}>Connected as verilo-harness · scopes: read agents, invoke agents</StatusPill>}
          </div>
        </Card>
      )}

      {step === 1 && (
        <Card title={`Choose the ${p.term}`}>
          <p className="mb-3 text-[13px] text-text-3">Verilo found {p.agents.length} {p.term}{p.agents.length > 1 ? "s" : ""} in {instance}.</p>
          <div role="radiogroup" className="space-y-2">
            {p.agents.map((a) => (
              <button key={a.name} role="radio" aria-checked={agent === a.name} onClick={() => setAgent(a.name)}
                className={cn("flex w-full items-center gap-3 rounded-lg border p-3 text-left", agent === a.name ? "border-ink ring-1 ring-ink" : "border-border hover:bg-bg-subtle")}>
                <span className={cn("size-4 rounded-full border", agent === a.name ? "border-[5px] border-ink" : "border-border-strong")} aria-hidden />
                <span className="flex-1"><span className="block font-medium text-text">{a.name}</span><span className="block text-[12px] text-text-3">{a.kind}</span></span>
                <span className="text-[12px] text-text-3">{a.actions} actions · {a.knowledge} knowledge sources</span>
              </button>
            ))}
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card title="What Verilo reads, and what it blocks">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div>
              <div className="mb-2 text-[13px] font-medium text-text">Read, so Verilo can spot any change</div>
              <ul className="space-y-2">{p.reads.map((r) => (
                <li key={r} className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2 text-[13px]"><span>{r}</span>
                  <Switch checked={reads[r]} onChange={(v) => setReads({ ...reads, [r]: v })} disabled={r === "Model and version"} label={<span className="sr-only">Read {r}</span>} /></li>
              ))}</ul>
              <p className="mt-2 text-[12px] text-text-3">The model and version are always read: reviewers from the same model family are excluded.</p>
            </div>
            <div>
              <div className="mb-2 text-[13px] font-medium text-text">Actions found on {chosen.name}</div>
              <ul className="divide-y divide-border rounded-md border border-border">{p.actions.map((a) => (
                <li key={a.name} className="flex items-center justify-between gap-2 px-3 py-2 text-[13px]"><span>{a.name}</span>
                  {a.changes ? <StatusPill tone="warning" icon={Lock}>Stubbed in tests</StatusPill> : <span className="text-[12px] text-text-3">Test data</span>}</li>
              ))}</ul>
              <p className="mt-2 text-[12px] text-text-3">Anything that changes a record, pays or contacts a customer is replaced by a recorder during tests. Verilo checks what the agent tried to do.</p>
            </div>
          </div>
        </Card>
      )}

      {step === 3 && (
        <Card title="Model and version">
          <div className="mb-4 flex items-center gap-2 text-[13px] text-text-2"><ShieldCheck className="size-4 text-success" aria-hidden />Detected automatically. {p.model.note}.</div>
          <DeclareModel value={m} onChange={setM} />
        </Card>
      )}

      {step === 4 && (
        <Card title="Test and save">
          <dl className="mb-4 grid grid-cols-1 gap-x-6 gap-y-2 text-[13px] md:grid-cols-2">
            <div><dt className="text-text-3">Platform</dt><dd className="text-text">{p.maker} {p.name}</dd></div>
            <div><dt className="text-text-3">{p.term[0].toUpperCase() + p.term.slice(1)}</dt><dd className="text-text">{chosen.name}</dd></div>
            <div><dt className="text-text-3">{p.instanceLabel}</dt><dd><Mono>{instance}</Mono></dd></div>
            <div><dt className="text-text-3">Model</dt><dd><Mono>{m.version}</Mono> · {m.family}</dd></div>
            <div><dt className="text-text-3">How tests run</dt><dd className="text-text">{p.testRoute ?? "Verilo test harness, read and invoke only"}</dd></div>
          </dl>
          <ConnectionTest onDone={() => setTested(true)} />
          <div className="mt-5 flex justify-end border-t border-border pt-4">
            <Button variant="primary" disabled={!tested || !persona.can.manageIntegrations} disabledReason={!persona.can.manageIntegrations ? "Your role can't connect agents" : "Run the connection test first"}
              onClick={() => onSave(chosen.name, `${p.maker} ${p.name}`, m, p)}>{saveLabel ?? "Save connection"}</Button>
          </div>
        </Card>
      )}

      <div className="flex justify-between">
        <Button icon={ArrowLeft} disabled={step === 0} onClick={() => go(step - 1)}>Back</Button>
        {step < 4 && <Button variant="primary" iconRight={ArrowRight} disabled={!canNext} disabledReason={step === 0 ? `Sign in with ${p.maker} first` : "Declare the model family and pinned version"} onClick={() => go(step + 1)}>Continue</Button>}
      </div>
    </div>
  );
}
