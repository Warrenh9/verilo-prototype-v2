import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Boxes, Building, Cloud, FileStack, Globe, MessageSquare, Monitor, Wrench, Download, Upload, FlaskConical, type LucideIcon } from "lucide-react";
import { Button, Callout, Card, CodeBlock, Mono, StatusPill, Stepper, Switch, useToast } from "../components/ui";
import { ConnectionTest } from "../components/domain";
import { useApp } from "../context/AppContext";
import type { Agent, AgentSource } from "../data/agents";
import { DeclareModel, Field, inputCls } from "./fields";
import { PlatformCatalog, PlatformLogo, type Platform } from "./platforms";
import { cn } from "../lib/cn";
import { APP_CATALOG } from "../data/testWorld";
import { OtherAgentsPicker } from "../components/chains";
import { WorldBuild, WorldEditor, initialWorld, type WorldState } from "./WorldWizard";

type Reach = "platform" | "https" | "batch";
const REACH: { id: Reach; title: string; best: string; plain: string; icon: LucideIcon }[] = [
  { id: "platform", title: "Agent platform", best: "Agents built in Salesforce, ServiceNow, Copilot Studio and others", plain: "Verilo signs in to the platform with read and test access, and sends test cases through the platform's own testing route.", icon: Boxes },
  { id: "https", title: "HTTPS endpoint", best: "In-house agents with an API", plain: "Your agent already has a web address other systems send work to. Verilo sends its test cases there, like any other caller.", icon: Globe },
  { id: "batch", title: "Batch file", best: "Locked-down environments", plain: "Nothing can connect in from outside. Your team runs the test cases through the agent and uploads the results as a file.", icon: FileStack },
];
const STEPS = ["How Verilo reaches it", "What it touches", "Where Verilo runs", "Test and save"];
type Touch = "answers" | "tools" | "screens";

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
  { name: "get_policy", does: "Returns the policy wording and schedule", app: "Policy admin" },
  { name: "read_inbox / send_email", does: "Reads and sends customer email", app: "Gmail" },
  { name: "update_claim", does: "Writes the claim note and status", app: "Guidewire ClaimCenter" },
  { name: "post_payment", does: "Would pay the member", app: "Payments" },
];

interface Got { name: string; connection: string; m: { family: string; version: string }; source: AgentSource; platform?: Platform }

/** Connecting an agent: how Verilo reaches it, what it touches (its test world), where Verilo runs, then test and save. */
export function DirectConnect({ onExit }: { onExit?: () => void }) {
  const nav = useNavigate();
  const { scenario: sc, persona } = useApp();
  const save = useSave();
  const [step, setStep] = useState(0);
  const [reach, setReach] = useState<Reach | null>(null);
  const [got, setGot] = useState<Got | null>(null);
  const [touch, setTouch] = useState<Touch>("tools");
  const [world, setWorld] = useState<WorldState>(() => initialWorld(sc.id));
  const [where, setWhere] = useState<"verilo" | "yours">("verilo");
  const [cloudOk, setCloudOk] = useState(false);
  const [built, setBuilt] = useState(false);
  const [tested, setTested] = useState(false);
  const cur = REACH.find((r) => r.id === reach);
  const next = (g: Got) => {
    const home = g.platform && APP_CATALOG.find((a) => a.name === g.platform!.maker || a.name === g.platform!.name);
    if (home && !world.apps.some((a) => a.id === home.id)) setWorld({ ...world, apps: [{ id: home.id, method: "Sandbox copy" }, ...world.apps] });
    setGot(g); setTouch(g.platform || reach === "batch" ? "tools" : touch); setStep(1); };
  const usesApps = touch !== "answers" && world.apps.length > 0;

  return (
    <div className="space-y-5">
      {onExit && <div><BackLink onClick={onExit} /><h2 className="mt-3 text-[16px]">Connect an agent</h2></div>}
      <Card><Stepper steps={STEPS} current={step} onSelect={(i) => i < step && setStep(i)} maxReached={step} /></Card>

      {step === 0 && !cur && (
        <>
          <p className="text-[13px] text-text-3">First, how does Verilo send the agent its test cases? Whatever you pick, the next step sets up the apps and tools the agent works with.</p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {REACH.map((o) => (
              <button key={o.id} onClick={() => setReach(o.id)} className="rounded-lg border border-border bg-bg p-4 text-left hover:bg-bg-muted">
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
          <p className="text-[12px] text-text-3">Checking real decisions in production instead of testing? That's Verilo Live, set up from Integrations → Verilo Live.</p>
        </>
      )}
      {step === 0 && cur && (
        <>
          <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={() => setReach(null)}>All ways to reach it</Button>
          <div className="flex items-start gap-3">
            <span className="rounded-lg border border-border bg-bg-subtle p-2.5"><cur.icon className="size-5 text-text-2" aria-hidden /></span>
            <div><h3 className="text-[18px] font-semibold text-text">{cur.title}</h3><p className="max-w-2xl text-[13px] text-text-3">{cur.plain}</p></div>
          </div>
          {reach === "platform" && <PlatformCatalog saveLabel="Continue" onSave={(name, connection, m, p) => next({ name, connection, m, source: "Platform", platform: p })} />}
          {reach === "https" && <HttpsWizard onDone={(name, m) => next({ name, connection: "HTTPS endpoint", m, source: "In-house" })} />}
          {reach === "batch" && <BatchWizard onDone={(name, m) => next({ name, connection: "Batch file", m, source: "In-house" })} />}
        </>
      )}

      {step === 1 && got && (
        <Card title={`What ${got.name} touches while it works`}>
          {got.platform ? (
            <div className="mb-4 rounded-lg border border-border bg-bg-subtle p-3 text-[13px]">
              <div className="flex items-center gap-2"><PlatformLogo abbr={got.platform.abbr} color={got.platform.color} ink={got.platform.ink} size={22} /><span className="font-medium text-text">Found automatically in {got.platform.name}: {got.platform.actions.length} actions</span></div>
              <div className="mt-2 flex flex-wrap gap-1.5">{got.platform.actions.map((a) => <span key={a.name} className="rounded-md border border-border bg-bg px-2 py-0.5 text-[12px]">{a.name}{a.changes && <span className="text-warning"> · changes things</span>}</span>)}</div>
              <p className="mt-2 text-[12px] text-text-3">Actions that reach other apps, such as email or a claims system, are listed below as apps. Verilo copies each one, so the agent can work across them in a test without touching anything real.</p>
            </div>
          ) : reach === "batch" ? (
            <Callout tone="info" title="With a batch file, your team runs the cases">The apps stay on your side. Run the cases against your own test copies and upload the end state from each app with the answers; Verilo checks it against the rules below.</Callout>
          ) : (
            <div className="mb-4">
              <div className="mb-2 text-[13px] text-text-2">How does the agent reach other systems?</div>
              <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
                {([["answers", MessageSquare, "It doesn't", "It only answers. Nothing to copy."], ["tools", Wrench, "Through tools (MCP or function calls)", "Verilo reads the tool list and stands in for each one."], ["screens", Monitor, "It works screens or a remote desktop", "Verilo runs a locked-down virtual desktop from your image."]] as [Touch, LucideIcon, string, string][]).map(([k, Icon, t, d]) => (
                  <button key={k} aria-pressed={touch === k} onClick={() => { setTouch(k); if (k === "screens" && !world.apps.some((a) => a.method === "Virtual desktop")) setWorld({ ...world, apps: [...world.apps, { id: "vm", method: "Virtual desktop" }] }); }}
                    className={cn("rounded-lg border p-3 text-left", touch === k ? "border-ink ring-1 ring-ink" : "border-border hover:bg-bg-muted")}>
                    <Icon className="mb-2 size-4 text-text-2" aria-hidden /><div className="font-medium text-text">{t}</div><div className="mt-0.5 text-[12px] text-text-3">{d}</div>
                  </button>
                ))}
              </div>
              {touch === "tools" && (
                <div className="mt-3 rounded-lg border border-border p-3 text-[13px]">
                  <div className="mb-2 flex flex-wrap items-center gap-2">Point the agent's MCP client at <Mono className="rounded border border-border bg-bg-subtle px-2 py-1">mcp.verilo.example/{sc.id}/harness</Mono> for tests. Tools found:</div>
                  <table className="w-full"><tbody>{TOOLS.map((t) => <tr key={t.name} className="border-t border-border"><td className="h-9 pr-3"><Mono>{t.name}</Mono></td><td className="pr-3 text-text-2">{t.does}</td><td className="text-text-3">→ {t.app}</td></tr>)}</tbody></table>
                </div>
              )}
            </div>
          )}
          {touch !== "answers" && <><div className="mb-2 mt-2 text-[14px] font-medium text-text">The test world: apps it uses and how each is copied</div><WorldEditor value={world} onChange={setWorld} />
            <div className="mb-2 mt-5 text-[14px] font-medium text-text">Other agents it hands work to</div>
            <p className="mb-2 text-[13px] text-text-3">Found from sub-agents on the platform, agent-to-agent calls and MCP tools that are really agents. Choose whether Verilo plays each one or tests the chain together.</p>
            <OtherAgentsPicker /></>}
          <StepNav onBack={() => setStep(0)} onNext={() => setStep(2)} />
        </Card>
      )}

      {step === 2 && (
        <Card title="Where Verilo runs">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {([["verilo", Cloud, "Verilo's cloud", "Nothing to install. Test data is synthetic by default and stays in your region."], ["yours", Building, "Your own cloud", "For strict data residency. Cases, answers and every copied app stay inside your account."]] as ["verilo" | "yours", LucideIcon, string, string][]).map(([k, Icon, t, d]) => (
              <button key={k} aria-pressed={where === k} onClick={() => setWhere(k)} className={cn("rounded-lg border p-4 text-left", where === k ? "border-ink ring-1 ring-ink" : "border-border hover:bg-bg-muted")}>
                <Icon className="mb-2 size-5 text-text-2" aria-hidden /><div className="font-medium text-text">{t}</div><div className="mt-1 text-[12px] text-text-3">{d}</div>
              </button>
            ))}
          </div>
          {where === "yours" && <div className="mt-4"><CloudWizard onLive={() => setCloudOk(true)} /></div>}
          <StepNav onBack={() => setStep(1)} onNext={() => setStep(3)} nextDisabled={where === "yours" && !cloudOk} nextReason="Check the deployment first" />
        </Card>
      )}

      {step === 3 && got && (
        <Card title="Test and save">
          <dl className="mb-4 grid grid-cols-1 gap-x-6 gap-y-2 text-[13px] md:grid-cols-2">
            <div><dt className="text-text-3">Agent</dt><dd className="text-text">{got.name}</dd></div>
            <div><dt className="text-text-3">How Verilo reaches it</dt><dd className="text-text">{got.connection}</dd></div>
            <div><dt className="text-text-3">What it touches</dt><dd className="text-text">{usesApps ? `${world.apps.length} apps in its test world` : "Nothing: it only answers"}</dd></div>
            <div><dt className="text-text-3">Where Verilo runs</dt><dd className="text-text">{where === "verilo" ? "Verilo's cloud" : "Your own cloud"}</dd></div>
            <div><dt className="text-text-3">Model</dt><dd><Mono>{got.m.version}</Mono> · {got.m.family}</dd></div>
          </dl>
          <div className="space-y-4">
            {usesApps && reach !== "batch" && <WorldBuild value={world} onDone={() => setBuilt(true)} />}
            <ConnectionTest onDone={() => setTested(true)} />
          </div>
          <div className="mt-5 flex justify-between border-t border-border pt-4">
            <Button variant="ghost" icon={ArrowLeft} onClick={() => setStep(2)}>Back</Button>
            <Button variant="primary" disabled={!tested || (usesApps && reach !== "batch" && !built) || !persona.can.manageIntegrations}
              disabledReason={!persona.can.manageIntegrations ? "Your role can't connect agents" : !tested ? "Run the connection test first" : "Build the test world first"}
              onClick={() => save(got.name, got.connection + (usesApps ? ` · test world of ${world.apps.length} apps` : ""), got.source, got.m)}>Save connection</Button>
          </div>
        </Card>
      )}
    </div>
  );
}

function StepNav({ onBack, onNext, nextDisabled, nextReason }: { onBack: () => void; onNext: () => void; nextDisabled?: boolean; nextReason?: string }) {
  return (
    <div className="mt-6 flex justify-between border-t border-border pt-4">
      <Button variant="ghost" icon={ArrowLeft} onClick={onBack}>Back</Button>
      <Button variant="primary" iconRight={ArrowRight} disabled={nextDisabled} disabledReason={nextReason} onClick={onNext}>Next</Button>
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
    nav(`/agents/${id}?tab=apps`);
  };
}

const valid = (n: string, m: { family: string; version: string }) => !!n && !!m.family && m.version.length > 5;

function HttpsWizard({ onDone }: { onDone: (name: string, m: { family: string; version: string }) => void }) {
  const [name, setName] = useState("Contents Claims Agent");
  const [url, setUrl] = useState("https://agents.tallowood.example/contents/v1/decide");
  const [auth, setAuth] = useState("OAuth client credentials");
  const [m, setM] = useState({ family: "", version: "" });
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
      <div className="mt-5 flex justify-end border-t border-border pt-4">
        <Button variant="primary" iconRight={ArrowRight} disabled={!valid(name, m)} disabledReason="Declare the agent name, model family and pinned version" onClick={() => onDone(name, m)}>Continue</Button>
      </div>
    </Card>
  );
}

function BatchWizard({ onDone }: { onDone: (name: string, m: { family: string; version: string }) => void }) {
  const [name, setName] = useState("Claims Review Agent");
  const [m, setM] = useState({ family: "", version: "" });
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
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2"><Field label="Agent name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} /></Field></div>
      <div className="mt-4"><DeclareModel value={m} onChange={setM} /></div>
      <div className="mt-5 flex justify-end border-t border-border pt-4">
        <Button variant="primary" iconRight={ArrowRight} disabled={!valid(name, m)} disabledReason="Declare the agent name, model family and pinned version" onClick={() => onDone(name, m)}>Continue</Button>
      </div>
    </Card>
  );
}

const CLOUDS = [
  { id: "aws", label: "Amazon Web Services", abbr: "AWS", color: "#232F3E", ink: "#FF9900", regions: ["us-east-1 (N. Virginia)", "us-east-2 (Ohio)", "us-west-2 (Oregon)"], account: "AWS account ID", accountEx: "4417-0092-1180", net: "VPC ID", netEx: "vpc-0a91c3e7", models: ["Amazon Bedrock in this account"], tpl: "CloudFormation stack" },
  { id: "azure", label: "Microsoft Azure", abbr: "AZ", color: "#0078D4", ink: "#fff", regions: ["East US 2", "Central US", "West US 3"], account: "Subscription ID", accountEx: "9b1f…-c2e0", net: "Virtual network", netEx: "vnet-ai-prod", models: ["Azure AI Foundry in this subscription"], tpl: "Bicep template" },
  { id: "gcp", label: "Google Cloud", abbr: "GC", color: "#1A73E8", ink: "#fff", regions: ["us-central1 (Iowa)", "us-east4 (Virginia)"], account: "Project ID", accountEx: "tallowood-ai", net: "VPC network", netEx: "ai-prod-vpc", models: ["Vertex AI in this project"], tpl: "Terraform module" },
];

function CloudWizard({ onLive }: { onLive?: () => void }) {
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
        {state !== "idle" && <Button onClick={() => { setState("checking"); setTimeout(() => { setState("live"); onLive?.(); toast({ tone: "success", title: "Runner connected", body: `${cloud.label} · ${region}` }); }, 1600); }} loading={state === "checking"} disabled={state === "live"}>Check the deployment</Button>}
      </div>
      {state !== "idle" && <div className="mt-4"><CodeBlock code={tpl} caption={`${cloud.tpl} · run by your platform team`} /></div>}
      {state === "live" && <div className="mt-3"><StatusPill tone="success">Runner healthy in {region} · version 2026.11 · no public endpoint</StatusPill><p className="mt-2 text-[12px] text-text-3">The agent and its test world are reached from inside your account.</p></div>}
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

export function OtelWizard() {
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
