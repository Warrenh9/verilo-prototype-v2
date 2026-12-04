import { useState } from "react";
import { ArrowLeft, CheckCircle2, Send } from "lucide-react";
import { Button, Card, Mono, StatusPill, useToast } from "../components/ui";
import { useApp } from "../context/AppContext";
import { govPlatforms } from "../data/governance";
import { Field, inputCls } from "./fields";
import { PlatformLogo } from "./platforms";

type Gov = (typeof govPlatforms)[number];
const FIELDS = [
  { v: "Risk tier", ex: "u_risk_tier" }, { v: "Accountable executive", ex: "u_accountable_exec" }, { v: "Latest decision and score", ex: "u_validation_outcome" },
  { v: "Open conditions", ex: "Related list: Issues" }, { v: "Accepted risks and expiry", ex: "Related list: Risk acceptances" },
  { v: "Fairness pairs result", ex: "u_fairness_result" }, { v: "Link to the sealed audit record", ex: "u_evidence_url" },
];

/** Set up the link to one governance platform: where it lives, which record Verilo updates, and which fields. */
export function GovSetup({ g, onBack }: { g: Gov; onBack: () => void }) {
  const { persona } = useApp();
  const toast = useToast();
  const [url, setUrl] = useState(g.url);
  const [map, setMap] = useState(FIELDS.map((f) => (g.id === "servicenow" ? f.ex : f.ex.replace(/^u_/, ""))));
  const [when, setWhen] = useState("After every recorded decision");
  const [signed, setSigned] = useState(false);
  const [tested, setTested] = useState<"no" | "busy" | "yes">("no");
  const send = () => { setTested("busy"); setTimeout(() => setTested("yes"), 1300); };
  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={onBack}>All integrations</Button>
      <div className="flex items-center gap-3">
        <PlatformLogo abbr={g.abbr} color={g.color} ink={g.ink} size={48} />
        <div><div className="text-[12px] text-text-3">Governance platform</div><h3 className="text-[18px] font-semibold text-text">Send results to {g.name}</h3></div>
      </div>
      <p className="max-w-3xl text-[13px] text-text-3">{g.name} stays your system of record. Verilo writes to it; it never reads your other records or changes anything it didn't create.</p>

      <Card title="1. Connect">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Instance URL"><input className={inputCls + " font-mono"} value={url} onChange={(e) => setUrl(e.target.value)} /></Field>
          <Field label="Record Verilo updates"><input className={inputCls} value={g.record} readOnly /></Field>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button onClick={() => setSigned(true)} disabled={signed} className="inline-flex h-10 items-center gap-2.5 rounded-md border border-border-strong bg-bg px-4 text-[14px] font-medium text-text hover:bg-bg-muted disabled:opacity-70">
            <PlatformLogo abbr={g.abbr} color={g.color} ink={g.ink} size={22} />Authorize Verilo in {g.name.split(" ")[0]}
          </button>
          {signed && <StatusPill tone="success" icon={CheckCircle2}>Authorized · write access to {g.record} only</StatusPill>}
        </div>
      </Card>

      <Card title="2. Match the fields" padded={false}>
        <table className="w-full text-[13px]">
          <thead className="bg-bg-subtle text-left text-text-3"><tr><th className="h-9 px-4 font-medium">From Verilo</th><th className="px-4 font-medium">To the {g.name.split(" ")[0]} field</th></tr></thead>
          <tbody>{FIELDS.map((f, i) => (
            <tr key={f.v} className="border-t border-border"><td className="px-4 py-2 text-text">{f.v}</td>
              <td className="px-4 py-2"><input aria-label={`${f.v} field`} className={inputCls + " mt-0 font-mono"} value={map[i]} onChange={(e) => setMap(map.map((x, j) => (j === i ? e.target.value : x)))} /></td></tr>
          ))}</tbody>
        </table>
      </Card>

      <Card title="3. When to send, then test">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field label="Send"><select className={inputCls} value={when} onChange={(e) => setWhen(e.target.value)}><option>After every recorded decision</option><option>After every test</option><option>Once a day</option></select></Field>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button icon={Send} onClick={send} loading={tested === "busy"} disabled={!signed}>Send a sample record</Button>
          {tested === "yes" && <StatusPill tone="success">Sample created · <Mono>{g.id === "servicenow" ? "AIS0001047" : "VER-SAMPLE-01"}</Mono></StatusPill>}
          {!signed && <span className="text-[12px] text-text-3">Authorize first.</span>}
        </div>
        <div className="mt-5 flex justify-end border-t border-border pt-4">
          <Button variant="primary" disabled={tested !== "yes" || !persona.can.manageIntegrations} disabledReason={!persona.can.manageIntegrations ? "Your role can't change integrations" : "Send a sample record first"}
            onClick={() => { toast({ tone: "success", title: `${g.name} connected`, body: `${when}. Each send is logged in the audit log.` }); onBack(); }}>Save integration</Button>
        </div>
      </Card>
    </div>
  );
}
