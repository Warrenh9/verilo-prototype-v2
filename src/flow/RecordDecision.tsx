import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Gavel } from "lucide-react";
import { Button, Card, StatusPill, useToast } from "../components/ui";
import { useApp } from "../context/AppContext";
import { enforcementFor } from "../data/governance";
import type { RunResult } from "../engine/scorer";
import { sd } from "../lib/demoClock";
import { decisionWord } from "./outcome";

type Choice = { id: string; label: string; primary?: boolean; kind: "approve" | "conditions" | "keep" | "wait" | "risk" };

/** Verilo recommends; the accountable person decides. Recording the decision switches on conditions and settles the change in Detect. */
export function RecordDecision({ result, current, candidate, agentName }: { result: RunResult; current: string; candidate: string; agentName: string }) {
  const { scenario: sc, decisions, addDecision, persona } = useApp();
  const toast = useToast();
  const nav = useNavigate();
  const [risk, setRisk] = useState(false);
  const [until, setUntil] = useState(sd("Dec 31, 2026"));
  const [why, setWhy] = useState("");
  const change = sc.detected.find((d) => d.agent.startsWith(agentName) && d.status !== "Cleared");
  const recorded = decisions.find((d) => d.kind === "Qualification decision" && d.evidence === sc.runMeta.evidencePack);
  const accepted = decisions.find((d) => d.kind === "Risk acceptance" && d.evidence === sc.runMeta.evidencePack);
  const enf = enforcementFor(sc);
  const today = new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  const choices: Choice[] = result.decision === "Approve" ? [{ id: "a", label: `Approve and switch on ${candidate}`, primary: true, kind: "approve" }, { id: "k", label: `Keep ${current} for now`, kind: "keep" }]
    : result.decision === "Approve with conditions" ? [{ id: "c", label: "Approve with the condition", primary: true, kind: "conditions" }, { id: "k", label: `Keep ${current} for now`, kind: "keep" }]
    : result.decision === "Reject" ? [{ id: "k", label: `Keep ${current} and send the fixes`, primary: true, kind: "keep" }, { id: "r", label: `Accept the risk and switch on ${candidate} anyway`, kind: "risk" }]
    : [{ id: "w", label: "Wait for the re-run (already booked)", primary: true, kind: "wait" }, { id: "r", label: "Accept the risk until the re-run", kind: "risk" }];

  const record = (c: Choice) => {
    if (c.kind === "risk" && !risk) { setRisk(true); return; }
    const title = c.kind === "approve" ? `Approved: switch to ${candidate}` : c.kind === "conditions" ? `Approved with conditions: switch to ${candidate}` : c.kind === "keep" ? `Held: stay on ${current}` : c.kind === "wait" ? "Waiting for the re-run" : `Risk accepted: switch to ${candidate}`;
    addDecision({ id: `d_q_${sc.id}`, kind: "Qualification decision", agent: agentName, title, detail: `Verilo recommended "${decisionWord[result.decision]}" (score ${result.score}). Decided by ${persona.name}.`,
      owner: persona.name, approvedBy: persona.name, date: today, status: c.kind === "wait" ? "Open" : "Closed", evidence: sc.runMeta.evidencePack, changeId: c.kind === "wait" || c.kind === "risk" ? undefined : change?.id });
    if (c.kind === "conditions") result.conditions.forEach((text, i) => addDecision({ id: `d_qc_${sc.id}_${i}`, kind: "Condition", agent: agentName, title: "Condition on approval", detail: text,
      owner: sc.agents.find((a) => a.name === agentName)?.owner ?? persona.name, approvedBy: persona.name, date: today, due: sd("Jan 11, 2027"), status: "Open", evidence: sc.runMeta.evidencePack,
      enforcement: { how: enf.how, seen: "Verilo Live starts checking once the rule is in" }, stage: 0, ends: enf.ends }));
    if (c.kind === "risk") addDecision({ id: `d_qr_${sc.id}`, kind: "Risk acceptance", agent: agentName, title: `Switch to ${candidate} despite "${decisionWord[result.decision]}"`, detail: why || "Accepted by the accountable executive.",
      owner: persona.name, approvedBy: persona.name, date: today, due: until, status: "Active", evidence: sc.runMeta.evidencePack, changeId: change?.id,
      enforcement: { how: "The agent's owner sends every case on the failing trap types to a person before the agent acts. Verilo re-tests weekly.", seen: "Verilo Live checks real decisions against it" },
      ends: "On expiry the change comes back to Detect as Action needed." });
    toast({ tone: "success", title: "Decision recorded", body: c.kind === "conditions" ? "Condition sent to the agent's owner. When they change the agent, Verilo detects it and re-tests." : "Logged in Decisions and the audit log." });
  };

  if (recorded) return (
    <Card title={<span className="inline-flex items-center gap-2"><Gavel className="size-4" aria-hidden />Decision recorded</span>} highlight>
      <div className="flex flex-wrap items-center gap-2 text-[14px] text-text">{recorded.title}<StatusPill tone="neutral">{recorded.date} · {recorded.approvedBy}</StatusPill></div>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] text-text-2">
        {recorded.title.startsWith("Approved with") && <li>Condition sent to the owner: {enf.how} <button className="font-medium text-brand-ink hover:underline" onClick={() => nav("/decisions")}>Track it in Decisions</button></li>}
        {accepted && <li>Risk accepted until {accepted.due}. Detect shows the change as accepted, and it comes back as Action needed when it expires.</li>}
        {recorded.changeId && <li>The change in Detect is marked decided.</li>}
        {recorded.status === "Open" && <li>Detect keeps the change open until the re-run finishes.</li>}
      </ul>
      <div className="mt-3 flex gap-2"><Button size="sm" onClick={() => nav("/decisions")}>See in Decisions</Button><Button size="sm" onClick={() => nav("/detect")}>See in Detect</Button></div>
    </Card>
  );

  return (
    <Card title={<span className="inline-flex items-center gap-2"><Gavel className="size-4" aria-hidden />Your decision</span>}>
      <p className="mb-3 text-[13px] text-text-2">Verilo recommends <b>{decisionWord[result.decision].toLowerCase()}</b>. The decision is yours: {sc.people.policyOwner.name} ({sc.people.policyOwner.title.split(",")[0]}) records it here. Recording it {result.decision === "Approve with conditions" ? "switches the condition on, " : ""}settles the change in Detect and adds it to the audit log.</p>
      {risk && (
        <div className="mb-3 space-y-2 rounded-lg border border-border bg-bg-subtle p-3 text-[13px]">
          <label className="block text-text-2">Why it's acceptable<textarea className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2" rows={2} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="For example: the vendor switches everyone on Nov 30 and every high-risk case already gets a human decision." /></label>
          <label className="block text-text-2">Expires<input className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2" value={until} onChange={(e) => setUntil(e.target.value)} /></label>
          <p className="text-[12px] text-text-3">While the risk is open, cases on the failing trap types go to a person and Verilo re-tests weekly.</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {choices.map((c) => (
          <Button key={c.id} variant={c.primary && !risk ? "primary" : c.kind === "risk" && risk ? "primary" : "secondary"} disabled={!persona.can.sign || (c.kind === "risk" && risk && !why.trim())}
            disabledReason={!persona.can.sign ? "Only the accountable policy owner records the decision" : "Say why the risk is acceptable"} onClick={() => record(c)}>
            {c.kind === "risk" && risk ? "Confirm risk acceptance" : c.label}
          </Button>
        ))}
      </div>
    </Card>
  );
}
