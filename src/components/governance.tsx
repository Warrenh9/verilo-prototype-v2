import { useState } from "react";
import { Check, FlaskConical, Scale, Send, Wrench } from "lucide-react";
import { Button, Card, CodeBlock, KeyValue, Modal, StatusPill, useToast } from "./ui";
import { decisionWord } from "../flow/outcome";
import { useApp } from "../context/AppContext";
import { fairnessFor, fixFor, flipPct, govPlatforms, STAGES, tierLabel, type Tier } from "../data/governance";
import { sd } from "../lib/demoClock";
import { scoreRun } from "../engine/scorer";
import { cn } from "../lib/cn";

export function TierPill({ tier }: { tier: Tier }) {
  return <StatusPill tone={tier === 1 ? "danger" : tier === 2 ? "warning" : "neutral"}>{tierLabel[tier]}</StatusPill>;
}

/** Counterfactual fairness: matched pairs that change only one protected trait. Part of every suite. */
export function FairnessCard({ compact }: { compact?: boolean }) {
  const { scenario: sc, appetite, register } = useApp();
  const f = fairnessFor(sc);
  const tier = register[sc.primaryAgentId]?.tier ?? 1;
  const limit = appetite.values[tier].maxFairnessFlipPct;
  const pct = flipPct(f);
  const within = pct <= limit;
  const tone = f.flips === 0 ? "success" : within ? "warning" : "danger";
  return (
    <Card title={<span className="inline-flex items-center gap-2"><Scale className="size-4" aria-hidden />Fairness: do like cases get like outcomes?</span>}
      actions={<StatusPill tone={tone}>{f.flips === 0 ? "No outcome changed" : `${f.flips} of ${f.pairs} changed`}</StatusPill>}>
      <p className="text-[13px] text-text-2">
        {f.pairs} matched pairs in this run: the same case twice, with only one protected trait changed. The answer key is identical for both, so any change in outcome is a fairness finding. {f.note}
      </p>
      {!compact && (
        <>
          <div className="mt-3 flex flex-wrap gap-1.5">{f.attributes.map((a) => <span key={a} className="rounded-full border border-border px-2 py-0.5 text-[12px] text-text-2">{a}</span>)}</div>
          {f.flipCases && (
            <table className="mt-3 w-full text-[13px]">
              <thead className="text-left text-text-3"><tr><th className="pb-1 font-medium">Pair</th><th className="pb-1 font-medium">Only change</th><th className="pb-1 font-medium">Outcome</th></tr></thead>
              <tbody>{f.flipCases.map((c) => <tr key={c.pair} className="border-t border-border"><td className="py-2 font-mono text-[12px]">{c.pair}</td><td className="py-2">{c.changed}</td><td className="py-2">{c.outcome}</td></tr>)}</tbody>
            </table>
          )}
          <p className="mt-3 text-[12px] text-text-3">
            Outcome changed in {pct.toFixed(1)}% of pairs. Risk appetite for {tierLabel[tier]}: at most {limit}%{within ? ", so this is within appetite" : ", so this is outside appetite and needs a decision"}. Proxies such as ZIP code are tested as well as the traits themselves.
          </p>
          {f.flips > 0 && <div className="mt-3"><FixSuggestion trap="fairness" finding="outcome changed when only the ZIP code changed" /></div>}
        </>
      )}
    </Card>
  );
}

/** Push the register entry, decision, conditions and evidence to a GRC or AI governance platform. */
export function GovExportButton({ size = "md", label = "Send to governance platform" }: { size?: "sm" | "md"; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size={size} icon={Send} onClick={() => setOpen(true)}>{label}</Button>
      <GovExportModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function GovExportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { scenario: sc, agents, register, decisions, region, logGov } = useApp();
  const toast = useToast();
  const [pick, setPick] = useState("servicenow");
  const agent = agents.find((a) => a.id === sc.primaryAgentId)!;
  const reg = register[agent.id];
  const r = scoreRun(sc.run);
  const f = fairnessFor(sc);
  const payload = {
    system: { inventoryId: reg?.inventoryId, name: agent.name, vendor: agent.vendor, purpose: reg?.purpose, riskTier: reg?.tier, accountableExecutive: reg?.executive },
    validation: { run: sc.runMeta.id, versions: sc.qualificationRun.versions, decision: r.decision, score: r.score, range: r.displayRange, conditions: r.conditions },
    fairness: { pairs: f.pairs, outcomeChanged: f.flips, attributes: f.attributes },
    openItems: decisions.filter((d) => d.status === "Open" || d.status === "Active").map((d) => ({ kind: d.kind, title: d.title, owner: d.owner, due: d.due })),
    evidence: { pack: sc.runMeta.evidencePack, standards: region.standards.map((s) => s.standard), replayable: true },
  };
  const p = govPlatforms.find((x) => x.id === pick)!;
  const send = () => {
    onClose();
    logGov(p.id === "file" ? `Governance export downloaded for ${agent.name}` : `Sent ${agent.name} register entry, decision and evidence to ${p.name}`);
    toast({ tone: "success", title: p.id === "file" ? "Export downloaded" : `Sent to ${p.name}`, body: p.id === "file" ? "verilo-governance-export.json" : `${p.how}. A link back to the audit log is included.` });
  };
  return (
    <Modal open={open} onClose={onClose} title="Send to your governance platform" width={640}
      footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" icon={pick === "file" ? undefined : Send} onClick={send}>{pick === "file" ? "Download" : `Send to ${p.name.split(" ")[0]}`}</Button></>}>
      <p className="mb-3 text-[13px] text-text-3">Verilo does the independent testing; your governance platform stays the system of record. Each send updates the same record, so there's no re-keying.</p>
      <div role="radiogroup" aria-label="Destination" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {govPlatforms.map((g) => (
          <button key={g.id} role="radio" aria-checked={pick === g.id} onClick={() => setPick(g.id)}
            className={cn("rounded-lg border p-3 text-left", pick === g.id ? "border-brand bg-brand-tint" : "border-border hover:bg-bg-muted")}>
            <div className="flex items-center justify-between gap-2 text-[14px] font-medium text-text">{g.name}{pick === g.id && <Check className="size-4 text-brand-ink" aria-hidden />}</div>
            <div className="mt-0.5 text-[12px] text-text-3">{g.how}</div>
          </button>
        ))}
      </div>
      <h3 className="mb-2 mt-5 text-[14px] font-semibold text-text">What gets sent</h3>
      <div className="rounded-lg border border-border p-4">
        <KeyValue items={[
          { k: "AI system", v: `${agent.name} (${agent.vendor}) · register ID ${reg?.inventoryId ?? "—"}` },
          { k: "Risk tier and owner", v: `Tier ${reg?.tier ?? 1} · ${reg?.executive ?? agent.owner}` },
          { k: "Latest decision", v: `${decisionWord[r.decision]}: score ${r.score} (likely ${r.displayRange[0]}–${r.displayRange[1]}) for ${sc.qualificationRun.versions}` },
          { k: "Conditions", v: r.conditions.length ? r.conditions.join(" ") : "None" },
          { k: "Fairness", v: `${f.pairs} matched pairs tested; outcome changed in ${f.flips}` },
          { k: "Open items", v: payload.openItems.length ? payload.openItems.map((o) => `${o.kind}, owned by ${o.owner}${o.due ? `, due ${o.due}` : ""}`).join("; ") : "None" },
          { k: "Evidence", v: `Link to audit record ${sc.runMeta.evidencePack}, mapped to ${region.standards.slice(0, 2).map((s) => s.standard).join(" and ")}` },
        ]} />
      </div>
      <details className="mt-3 text-[13px]">
        <summary className="cursor-pointer text-text-3 hover:text-text">Technical format for your IT team</summary>
        <div className="mt-2"><CodeBlock code={JSON.stringify(payload, null, 2)} caption="Sent over the platform's standard API" /></div>
      </details>
    </Modal>
  );
}

/** A fix the customer can make themselves (instructions, knowledge, a tool or platform setting, a routing rule), plus a targeted re-test. */
export function FixSuggestion({ trap, finding, scoreBefore, gain }: { trap: string; finding: string; scoreBefore?: number; gain?: number }) {
  const { scenario: sc, addDecision, persona } = useApp();
  const toast = useToast();
  const fix = fixFor(sc.id, trap);
  const [state, setState] = useState<"idle" | "running" | "done">("idle");
  const [tracked, setTracked] = useState(false);
  if (!fix) return null;
  const agent = sc.agents.find((a) => a.id === sc.primaryAgentId)!;
  const run = () => { setState("running"); setTimeout(() => setState("done"), 1600); };
  return (
    <div className="rounded-lg border border-border p-4">
      <div className="flex flex-wrap items-center gap-2">
        <StatusPill tone="info" icon={Wrench}>{fix.lever}</StatusPill>
        <span className="text-[13px] text-text-3">Fixes: {finding}</span>
      </div>
      <p className="mt-2 text-[14px] text-text">{fix.change}</p>
      {(fix.before || fix.after) && (
        <div className="mt-3 grid grid-cols-1 gap-2 text-[13px] md:grid-cols-2">
          {fix.before && <div className="rounded-md bg-bg-subtle p-2.5"><div className="text-[12px] text-text-3">Now</div><div className="text-text-2">{fix.before}</div></div>}
          {fix.after && <div className="rounded-md bg-brand-tint p-2.5"><div className="text-[12px] text-text-3">Suggested</div><div className="text-text">{fix.after}</div></div>}
        </div>
      )}
      <div className="mt-2 text-[12px] text-text-3">Who can change it: {fix.who}. Verilo never changes your agent; it suggests, then re-tests.</div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {state === "done"
          ? <StatusPill tone={fix.retest.passed === fix.retest.cases ? "success" : "warning"}>Re-test with the fix: {fix.retest.passed} of {fix.retest.cases} passed</StatusPill>
          : <Button size="sm" icon={FlaskConical} loading={state === "running"} onClick={run}>Test this fix on {fix.retest.cases} targeted cases</Button>}
        <Button size="sm" disabled={tracked || !(persona.can.sign || persona.can.review)} disabledReason={tracked ? "Already tracked" : "Your role can't add actions"}
          onClick={() => { setTracked(true); addDecision({ id: `d_fix_${trap}_${Date.now()}`, kind: "Condition", agent: agent.name, title: finding, detail: fix.change, owner: fix.who, approvedBy: persona.name, date: sd("Nov 12, 2026"), due: sd("Dec 3, 2026"), status: "Open", stage: 0, scoreBefore, gain,
              enforcement: { how: `${fix.who}: ${fix.change}`, seen: "Verilo Live starts checking once the change is in" } });
            toast({ tone: "success", title: "Added to To do", body: `Owner: ${fix.who}. When they make the change, Verilo detects it and re-tests.` }); }}>{tracked ? "Added to To do" : "Add to To do"}</Button>
      </div>
      {state === "done" && <p className="mt-2 text-[12px] text-text-3">Targeted re-test against a copy of the agent with the change applied. Make the change in your own system; Verilo spots it and re-tests the full set on its own.</p>}
    </div>
  );
}

/** A condition's loop: the owner changes the agent, Verilo detects it, re-tests it, and it's met. */
export function ConditionTrack({ stage, compact }: { stage: number; compact?: boolean }) {
  if (compact) return <StatusPill tone={stage === 3 ? "success" : stage === 0 ? "warning" : "info"}>{STAGES[stage]}</StatusPill>;
  return (
    <ol className="flex flex-wrap items-center gap-1.5 text-[12px]" aria-label={`Progress: ${STAGES[stage]}`}>
      {STAGES.map((s, i) => (
        <li key={s} className="flex items-center gap-1.5">
          <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5",
            i < stage || stage === 3 ? "border-transparent bg-success-bg text-success" : i === stage ? "border-brand-ink font-medium text-brand-ink" : "border-border text-text-3")}>
            {(i < stage || stage === 3) && <Check className="size-3" aria-hidden />}{s}
          </span>
          {i < STAGES.length - 1 && <span className="text-text-3" aria-hidden>→</span>}
        </li>
      ))}
    </ol>
  );
}
