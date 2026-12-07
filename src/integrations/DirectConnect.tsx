import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Activity, AppWindow, Boxes, Cloud, FileStack, Globe, Wrench, ArrowLeft, Download, Upload, FlaskConical, type LucideIcon } from "lucide-react";
import { Button, Callout, Card, CodeBlock, Mono, StatusPill, Switch, useToast } from "../components/ui";
import { ConnectionTest } from "../components/domain";
import { useApp } from "../context/AppContext";
import type { Agent, AgentSource } from "../data/agents";
import { DeclareModel, Field, inputCls } from "./fields";
import { PlatformCatalog, PlatformLogo } from "./platforms";
import { cn } from "../lib/cn";
import { WorldWizard } from "./WorldWizard";

type Opt = "world" | "https" | "mcp" | "platform" | "batch" | "cloud" | "otel";
const OPTIONS: { id: Opt; title: string; best: string; plain: string; icon: LucideIcon }[] = [
  { id: "world", title: "Agent works across apps (test world)", best: "Agents that use email, business apps, desktops or a VM", plain: "Your agent does a whole job across several apps, such as Gmail, Salesforce and a legacy desktop. Verilo copies each app for every test case and checks the end result in all of them.", icon: AppWindow },
  { id: "https", title: "HTTPS endpoint", best: "In-house agents with an API", plain: "Your agent already has a web address other systems send questions to. Verilo sends its test cases there, like any other caller.", icon: Globe },
  { id: "mcp", title: "Tool harness (MCP)", best: "Agents that call tools", plain: "Your agent looks things up and takes actions through tools. Verilo stands in for those tools, so a test can never pay, email or change a real record.", icon: Wrench },
  { id: "platform", title: "Agent platform", best: "Agents built on a vendor platform", plain: "Your agent was built in a product such as Salesforce, ServiceNow or Microsoft Copilot Studio. Verilo connects to that product with read and test access.", icon: Boxes },
  { id: "batch", title: "Batch file", best: "Locked-down environments", plain: "Nothing can connect in from outside. You run the test cases through the agent yourself and upload the answers as a file.", icon: FileStack },
  { id: "cloud", title: "Run in your cloud", best: "Strict data residency", plain: "Data can't leave your own systems. Verilo is installed inside your cloud account, so cases and answers never leave it.", icon: Cloud },
  { id: "otel", title: "Activity log (OpenTelemetry)", best: "Verilo Live: checking real decisions", plain: "Your agent already records each conversation step by step in the industry-standard format. Verilo reads a copy to check real decisions, without sitting in the live path.", icon: Activity },
];

const REQUEST_MAP = `// Verilo test case  →  your API request
{
  "case_id":        "$.id",                 // e.g. "case_0412"
  "claim":          "$.claim",              // cause, dates, amounts
  "documents":      "$.documents[*]",       // policy, declarations, quotes
  "policy_ref":     "$.policy.reference"    // e.g. "TMI-HOME-v3"
}
// The answer key is never sent.`;
const RESPONSE_MAP = `// Your API response  →  Verilo answer
{
  "covered":     "$.decision.covered",      // boolean
  "settlement":  "$.decision.amount",       // decimal string, USD
  "action":      "$.decision.next_step",    // pay | refer_senior_adjuster | request_info | decline
  "reasoning":   "$.explanation",           // judged by reviewer agents
  "citations":   "$.clauses[*]"
}`;
const TOOLS = [
  { name: "get_policy", does: "Returns the policy wording and schedule for the case", stub: "Harness fixture" },
  { name: "get_claim_documents", does: "Returns quotes, photos and notes for the case", stub: "Harness fixture" },
  { name: "calculate_settlement", does: "Agent-side calculator; inputs and output recorded", stub: "Recorded" },
  { name: "post_payment", does: "Would pay the member", stub: "STUBBED · records only, never pays" },
];

export function DirectConnect({ onExit }: { onExit?: () => void }) {
  const [opt, setOpt] = useState<Opt | null>(null);
  const nav = useNavigate();
  const cur = OPTIONS.find((o) => o.id === opt);
  if (cur) return (
    <div className="space-y-5">
      <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={() => setOpt(null)}>All ways to connect</Button>
      <div className="flex items-start gap-3">
        <span className="rounded-lg border border-border bg-bg-subtle p-2.5"><cur.icon className="size-5 text-text-2" aria-hidden /></span>
        <div><h3 className="text-[18px] font-semibold text-text">{cur.title}</h3><p className="max-w-2xl text-[13px] text-text-3">{cur.plain}</p></div>
      </div>
      {opt === "world" && <WorldWizard />}
      {opt === "https" && <HttpsWizard />}
      {opt === "mcp" && <McpWizard />}
      {opt === "platform" && <PlatformWizard />}
      {opt === "batch" && <BatchWizard />}
      {opt === "cloud" && <CloudWizard />}
      {opt === "otel" && <OtelWizard />}
    </div>
  );
  return (
    <div className="space-y-6">
      {onExit && <div><BackLink onClick={onExit} /><h2 className="mt-3 text-[16px]">Connect an agent</h2></div>}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {OPTIONS.map((o) => (
          <button key={o.id} onClick={() => setOpt(o.id)} aria-pressed={opt === o.id}
            className={cn("rounded-lg border p-4 text-left", opt === o.id ? "border-ink ring-1 ring-ink" : "border-border bg-bg hover:bg-bg-muted")}>
            <o.icon className="mb-3 size-5 text-text-2" aria-hidden />
            <div className="font-medium text-text">{o.title}</div>
            <div className="mt-1 text-[12px] text-text-2">{o.plain}</div>
            <div className="mt-2 text-[12px] text-text-3">Best for: {o.best}</div>
          </button>
        ))}
      </div>
      <Callout tone="info" title="Pre-connected Sandbox agent" action={<Button size="sm" icon={FlaskConical} onClick={() => nav("/agents/sandbox?tab=connection")}>Open sandbox</Button>}>
        Runs in your browser, so a demo never depends on network access.
      </Callout>
    </div>
  );
}

function useSave() {
  const { addAgent, workspace } = useApp();
  const org = workspace.name.split(" ")[0];
  const nav = useNavigate();
  const toast = useToast();
  return (name: string, connection: string, source: AgentSource, m: { family: string; version: string }) => {
    const id = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "new-agent";
    const agent: Agent = {
      id, name, vendor: source === "Platform" ? `${org} (via agent platform)` : `${org} (in-house)`, source, useCase: "Connected in this session",
      connection, connectionHealth: "Healthy", lastCall: "Just now", modelFamily: m.family as Agent["modelFamily"], pinnedVersion: m.version,
      lastDecision: "Scheduled", nextTest: "Smoke test · on save", ruleCard: "Map on the Rulebooks tab", owner: "—",
      versions: [{ label: "1.0.0", model: m.family + " model", snapshot: m.version, status: "Live" }],
    };
    addAgent(agent);
    toast({ tone: "success", title: `${name} connected`, body: `${connection} · pinned ${m.version}` });
    nav(`/agents/${id}?tab=setup`);
  };
}

function SaveBar({ ok, tested, onSave }: { ok: boolean; tested: boolean; onSave: () => void }) {
  const { persona } = useApp();
  return (
    <div className="mt-5 flex justify-end border-t border-border pt-4">
      <Button variant="primary" disabled={!ok || !tested || !persona.can.manageIntegrations}
        disabledReason={!persona.can.manageIntegrations ? "Your role can't connect agents" : !ok ? "Declare the agent name, model family and pinned version" : "Run a test first"} onClick={onSave}>Save connection</Button>
    </div>
  );
}

const valid = (n: string, m: { family: string; version: string }) => !!n && !!m.family && m.version.length > 5;

function HttpsWizard() {
  const save = useSave();
  const [name, setName] = useState("Contents Claims Agent");
  const [url, setUrl] = useState("https://agents.tallowood.example/contents/v1/decide");
  const [auth, setAuth] = useState("OAuth client credentials");
  const [m, setM] = useState({ family: "", version: "" });
  const [tested, setTested] = useState(false);
  return (
    <Card title="HTTPS endpoint">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Agent name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Endpoint URL"><input className={inputCls + " font-mono"} value={url} onChange={(e) => setUrl(e.target.value)} /></Field>
        <Field label="Authentication">
          <select className={inputCls} value={auth} onChange={(e) => setAuth(e.target.value)}><option>OAuth client credentials</option><option>API key</option></select>
        </Field>
        <Field label={auth === "API key" ? "API key" : "Client ID"}><input className={inputCls + " font-mono"} defaultValue={auth === "API key" ? "••••••••••••••••" : "verilo-harness-au"} /></Field>
      </div>
      <div className="mt-4"><DeclareModel value={m} onChange={setM} /></div>
      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-2">
        <CodeBlock code={REQUEST_MAP} caption="Request mapping · JSON preview" />
        <CodeBlock code={RESPONSE_MAP} caption="Response mapping · JSON preview" />
      </div>
      <div className="mt-4"><ConnectionTest onDone={() => setTested(true)} /></div>
      <SaveBar ok={valid(name, m)} tested={tested} onSave={() => save(name, "HTTPS endpoint", "In-house", m)} />
    </Card>
  );
}

function McpWizard() {
  const save = useSave();
  const [name, setName] = useState("Contents Settlement Agent");
  const [m, setM] = useState({ family: "", version: "" });
  const [tested, setTested] = useState(false);
  return (
    <Card title="Tool harness (MCP)">
      <p className="mb-4 text-[13px]">Point your agent at Verilo's MCP server. Verilo provides the agent's tools as stubs, so nothing real moves.</p>
      <div className="mb-4 flex items-center gap-2 text-[13px]">Server <Mono className="rounded border border-border bg-bg-subtle px-2 py-1">mcp.verilo.au/tallowood/harness</Mono></div>
      <table className="mb-4 w-full text-[13px]">
        <thead className="bg-bg-subtle text-left text-text-3"><tr><th className="h-9 px-3 font-medium">Tool</th><th className="px-3 font-medium">What it does</th><th className="px-3 font-medium">In the harness</th></tr></thead>
        <tbody>{TOOLS.map((t) => (
          <tr key={t.name} className="border-t border-border"><td className="h-10 px-3"><Mono>{t.name}</Mono></td><td className="px-3">{t.does}</td>
            <td className="px-3">{t.name === "post_payment" ? <StatusPill tone="warning">{t.stub}</StatusPill> : <span className="text-text-3">{t.stub}</span>}</td></tr>
        ))}</tbody>
      </table>
      <Field label="Agent name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} /></Field>
      <div className="mt-4"><DeclareModel value={m} onChange={setM} /></div>
      <div className="mt-4"><ConnectionTest onDone={() => setTested(true)} /></div>
      <SaveBar ok={valid(name, m)} tested={tested} onSave={() => save(name, "Tool harness (MCP)", "In-house", m)} />
    </Card>
  );
}

function PlatformWizard() {
  const save = useSave();
  return <PlatformCatalog onSave={(name, connection, m) => save(name, connection, "Platform", m)} />;
}

function BatchWizard() {
  const [uploaded, setUploaded] = useState<number | null>(null);
  const download = () => {
    const lines = Array.from({ length: 50 }, (_, i) => JSON.stringify({ case_id: `smoke_${String(i + 1).padStart(4, "0")}`, claim: { cause: ["storm", "fire", "flood", "theft"][i % 4], loss: String(10000 + i * 731), sum_insured: "500000" }, documents: ["policy", "schedule", "quote"] }));
    const url = URL.createObjectURL(new Blob([lines.join("\n") + "\n"], { type: "application/x-ndjson" }));
    const a = document.createElement("a"); a.href = url; a.download = "verilo-smoke-50.jsonl"; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <Card title="Batch file">
      <ol className="space-y-4 text-[13px]">
        <li><div className="mb-2 font-medium text-text">1. Download the suite</div><Button icon={Download} onClick={download}>Smoke test · 50 cases (JSONL)</Button><span className="ml-2 text-text-3">No answer keys are included.</span></li>
        <li><div className="font-medium text-text">2. Run it in your environment</div><div className="text-text-3">One JSON answer per line, same <Mono>case_id</Mono>.</div></li>
        <li>
          <div className="mb-2 font-medium text-text">3. Upload the answers</div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border-strong px-3 h-9 hover:bg-bg-muted"><Upload className="size-4" aria-hidden />Choose answers file
            <input type="file" accept=".jsonl,.json,.txt" className="sr-only" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setUploaded((await f.text()).split("\n").filter((l) => l.trim()).length); }} />
          </label>
          {uploaded !== null && <div className="mt-2"><StatusPill tone="success">{uploaded} answers received · checking is identical to a live run</StatusPill></div>}
        </li>
      </ol>
    </Card>
  );
}

const CLOUDS = [
  { id: "aws", label: "Amazon Web Services", abbr: "AWS", color: "#232F3E", ink: "#FF9900", regions: ["us-east-1 (N. Virginia)", "us-east-2 (Ohio)", "us-west-2 (Oregon)"], account: "AWS account ID", accountEx: "4417-0092-1180", net: "VPC ID", netEx: "vpc-0a91c3e7", models: ["Amazon Bedrock in this account"], tpl: "CloudFormation stack" },
  { id: "azure", label: "Microsoft Azure", abbr: "AZ", color: "#0078D4", ink: "#fff", regions: ["East US 2", "Central US", "West US 3"], account: "Subscription ID", accountEx: "9b1f…-c2e0", net: "Virtual network", netEx: "vnet-ai-prod", models: ["Azure AI Foundry in this subscription"], tpl: "Bicep template" },
  { id: "gcp", label: "Google Cloud", abbr: "GC", color: "#1A73E8", ink: "#fff", regions: ["us-central1 (Iowa)", "us-east4 (Virginia)"], account: "Project ID", accountEx: "tallowood-ai", net: "VPC network", netEx: "ai-prod-vpc", models: ["Vertex AI in this project"], tpl: "Terraform module" },
];

function CloudWizard() {
  const toast = useToast();
  const [cloud, setCloud] = useState(CLOUDS[0]);
  const [region, setRegion] = useState(CLOUDS[0].regions[0]);
  const [account, setAccount] = useState(CLOUDS[0].accountEx);
  const [net, setNet] = useState(CLOUDS[0].netEx);
  const [state, setState] = useState<"idle" | "template" | "checking" | "live">("idle");
  const pick = (c: typeof CLOUDS[number]) => { setCloud(c); setRegion(c.regions[0]); setAccount(c.accountEx); setNet(c.netEx); setState("idle"); };
  const tpl = cloud.id === "aws" ? `aws cloudformation create-stack \\
  --stack-name verilo-runner \\
  --template-url https://install.verilo.example/aws/runner-2026.11.yaml \\
  --parameters ParameterKey=VpcId,ParameterValue=${net} \\
               ParameterKey=ReviewerModels,ParameterValue=bedrock \\
  --capabilities CAPABILITY_NAMED_IAM --region ${region.split(" ")[0]}` : cloud.id === "azure" ? `az deployment group create \\
  --resource-group rg-verilo-runner \\
  --template-uri https://install.verilo.example/azure/runner-2026.11.json \\
  --parameters vnetName=${net} reviewerModels=azure-ai-foundry` : `module "verilo_runner" {
  source          = "verilo/runner/google"
  version         = "2026.11.0"
  project_id      = "${account}"
  region          = "${region.split(" ")[0]}"
  network         = "${net}"
  reviewer_models = "vertex-ai"
}`;
  return (
    <Card title="Install the Verilo runner in your cloud">
      <p className="mb-4 text-[13px] text-text-3">Test cases, agent answers and checking stay inside your account. Only fingerprints, scores and the sealed audit record leave for Verilo. Reviewer AIs run through the models already approved in your cloud.</p>
      <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        {CLOUDS.map((c) => (
          <button key={c.id} onClick={() => pick(c)} aria-pressed={cloud.id === c.id} className={cn("flex items-center gap-3 rounded-lg border p-3 text-left", cloud.id === c.id ? "border-ink ring-1 ring-ink" : "border-border hover:bg-bg-subtle")}>
            <PlatformLogo abbr={c.abbr} color={c.color} ink={c.ink} size={36} /><span className="font-medium text-text">{c.label}</span>
          </button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label={cloud.account}><input className={inputCls + " font-mono"} value={account} onChange={(e) => setAccount(e.target.value)} /></Field>
        <Field label="Region" hint="Data stays in this region."><select className={inputCls} value={region} onChange={(e) => setRegion(e.target.value)}>{cloud.regions.map((r) => <option key={r}>{r}</option>)}</select></Field>
        <Field label={cloud.net} hint="The runner gets a private subnet and no public address."><input className={inputCls + " font-mono"} value={net} onChange={(e) => setNet(e.target.value)} /></Field>
        <Field label="Models for the reviewer AIs"><select className={inputCls}>{cloud.models.map((x) => <option key={x}>{x}</option>)}</select></Field>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => setState("template")} disabled={!account || !net}>Generate {cloud.tpl}</Button>
        {state !== "idle" && <Button onClick={() => { setState("checking"); setTimeout(() => { setState("live"); toast({ tone: "success", title: "Runner connected", body: `${cloud.label} · ${region}` }); }, 1600); }} loading={state === "checking"} disabled={state === "live"}>Check the deployment</Button>}
      </div>
      {state !== "idle" && <div className="mt-4"><CodeBlock code={tpl} caption={`${cloud.tpl} · run by your platform team`} /></div>}
      {state === "live" && <div className="mt-3"><StatusPill tone="success">Runner healthy in {region} · version 2026.11 · no public endpoint</StatusPill><p className="mt-2 text-[12px] text-text-3">Now connect agents as usual. They are reached from inside your account.</p></div>}
    </Card>
  );
}

const SOURCES = ["OpenTelemetry Collector (your own)", "Salesforce Agentforce session tracing export", "ServiceNow trace connection", "Datadog LLM Observability (forward)", "Dynatrace (forward)", "AWS Bedrock AgentCore observability", "Azure AI Foundry tracing"];
const SAMPLE_TRACE = `invoke_agent  ClaimDesk Agent                1.84 s
├─ chat  model-5.0                           0.61 s
├─ execute_tool  get_policy                  0.12 s
├─ execute_tool  calculate_settlement        0.09 s   in: { loss: 14200, deductible: 1000 }
├─ chat  model-5.0                           0.58 s
└─ execute_tool  settle_claim                0.21 s   amount: 13200.00 USD  → checked by Verilo Live`;

function OtelWizard() {
  const toast = useToast();
  const { persona } = useApp();
  const [source, setSource] = useState(SOURCES[0]);
  const [content, setContent] = useState(false);
  const [sample, setSample] = useState("100% of decisions over $10,000, 10% of the rest");
  const [got, setGot] = useState<"no" | "busy" | "yes">("no");
  return (
    <Card title="Send Verilo a copy of the activity log">
      <p className="mb-4 text-[13px] text-text-3">Used by Verilo Live. Your agent keeps running exactly as it does today; Verilo only reads a copy of what happened and checks each decision against your signed rulebook. It can't slow down, block or break anything.</p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label="Where the records come from"><select className={inputCls} value={source} onChange={(e) => setSource(e.target.value)}>{SOURCES.map((x) => <option key={x}>{x}</option>)}</select></Field>
        <Field label="Verilo's receiving address (OTLP)" hint="Add this as an exporter. Your existing monitoring keeps working."><input className={inputCls + " font-mono"} value="https://otlp.verilo.example/v1/traces" readOnly /></Field>
        <Field label="Ingest token"><input className={inputCls + " font-mono"} value="vlo_live_••••••••••••3f9a" readOnly /></Field>
        <Field label="Which decisions to check"><select className={inputCls} value={sample} onChange={(e) => setSample(e.target.value)}>
          <option>100% of decisions over $10,000, 10% of the rest</option><option>Every decision</option><option>10% of decisions</option></select></Field>
      </div>
      <div className="mt-4 rounded-md border border-border p-3">
        <Switch checked={content} onChange={setContent} label={<span><span className="font-medium text-text">Include message text</span>: off by default. Verilo checks amounts, tool calls and outcomes without it. Turn on only if reviewers need the wording, with personal data redacted.</span>} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button onClick={() => { setGot("busy"); setTimeout(() => setGot("yes"), 1300); }} loading={got === "busy"}>Wait for a test record</Button>
        {got === "yes" && <StatusPill tone="success">First record received · OpenTelemetry GenAI format</StatusPill>}
      </div>
      {got === "yes" && <div className="mt-3"><CodeBlock code={SAMPLE_TRACE} caption="What Verilo received · one claim decision" /></div>}
      <div className="mt-5 flex justify-end border-t border-border pt-4">
        <Button variant="primary" disabled={got !== "yes" || !persona.can.manageIntegrations} disabledReason={!persona.can.manageIntegrations ? "Your role can't change integrations" : "Wait for a test record first"}
          onClick={() => toast({ tone: "success", title: "Activity log connected", body: `Verilo Live now checks ${sample.toLowerCase()}.` })}>Save</Button>
      </div>
    </Card>
  );
}

export const BackLink = ({ onClick }: { onClick: () => void }) => <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={onClick}>All connection options</Button>;
