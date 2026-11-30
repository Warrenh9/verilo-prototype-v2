import { useState } from "react";
import { FileText, PenLine, ShieldCheck, TriangleAlert } from "lucide-react";
import { Button, Card, CodeBlock, KeyValue, Mono, StatusPill, Term, useToast } from "../components/ui";
import { DecisionPill } from "../components/domain";
import { useQualify } from "../context/QualifyContext";
import { useApp } from "../context/AppContext";
import { cn } from "../lib/cn";

/** Rules step for the non-claims walkthroughs: the rule card is drafted from the workspace's policies and signed here. */
export function ScenarioRulesStep() {
  const { selectedCard, signCard, resolved, setResolved } = useQualify();
  const { persona, scenario: sc } = useApp();
  const toast = useToast();
  const [signing, setSigning] = useState(false);
  const card = selectedCard!;
  const r = sc.rule;
  const x = r.crossCheck;
  const settled = resolved || card.status === "Signed" || !x;

  const sign = async () => {
    setSigning(true);
    await signCard(card.card.id, persona.title);
    setSigning(false);
    toast({ tone: "success", title: "Rule card signed", body: "Fingerprint recorded. Run is unlocked." });
  };

  return (
    <div className="space-y-6">
      <Card title="Rule card" actions={<DecisionPill label={card.status} />}>
        <div className="text-[15px] font-semibold text-text">{r.name}</div>
        <div className="mb-3 text-[12px] text-text-3">Version <Mono>{r.version}</Mono> · {card.extractor}</div>
        <div className="text-[13px] text-text-3">Drafted from these documents, read straight from the policy library:</div>
        <ul className="mt-2 space-y-1.5">
          {r.docs.map((d) => (
            <li key={d.ref} className="flex flex-wrap items-center gap-2 text-[13px]">
              <FileText className="size-4 text-text-3" aria-hidden /><span className="text-text">{d.title}</span><Mono className="text-text-3">{d.ref}</Mono>
              <span className="text-text-3">· effective {d.effective}</span>{d.note && <StatusPill tone="info">{d.note}</StatusPill>}
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card title="The rules, in plain English" padded={false}>
          <table className="w-full text-[13px]">
            <tbody>
              {r.fields.map((f) => (
                <tr key={f.label} className="border-b border-border last:border-b-0 align-top">
                  <td className="w-[34%] px-4 py-2.5 text-text-3">{f.label}</td>
                  <td className="px-2 py-2.5 text-text">{f.value}</td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right"><Mono className="text-text-3">{f.source}</Mono></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card title="Source clauses" padded={false}>
          <ul>
            {r.clauses.map((c) => (
              <li key={c.id} className="flex gap-3 border-b border-border px-4 py-2.5 text-[13px] last:border-b-0">
                <Mono className="w-10 shrink-0 text-text-3">{c.id}</Mono>
                <div className="min-w-0">
                  <div className={cn(c.deletedBy ? "text-text-3 line-through" : "text-text-2")}>{c.text}</div>
                  <div className="mt-0.5 text-[12px] text-text-3">{c.source}</div>
                  {c.deletedBy && <div className="mt-0.5 text-[12px] text-danger">Deleted by {c.deletedBy}</div>}
                  {c.insertedBy && <div className="mt-0.5 text-[12px] text-info">Changed in {c.insertedBy}</div>}
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {x && (
        <Card title="Cross-check by a second extractor">
          <p className="mb-3 text-[13px] text-text-3">Extractor A drafted the card. Extractor B, from a different AI provider, read the same documents on its own. {x.agreed} rules agreed; 1 differed. Only the policy owner can settle a difference.</p>
          <div className="rounded-lg border border-[#FEDF89] bg-warning-bg p-4 text-[13px]">
            <div className="mb-2 flex items-center gap-2 font-semibold text-warning"><TriangleAlert className="size-4" aria-hidden />Difference: {x.field}</div>
            <div className="grid grid-cols-2 gap-4">
              <div><div className="text-[12px] text-text-3">Extractor A</div><div className="text-text">{x.a}</div></div>
              <div><div className="text-[12px] text-text-3">Extractor B</div><div className="text-text">{x.b}</div><div className="text-[12px] text-text-3">{x.cause}</div></div>
            </div>
            <div className="mt-3 border-t border-[#FEDF89] pt-3">
              {settled
                ? <><StatusPill tone="success">Resolved</StatusPill> <span className="ml-1 text-text-2">"{x.resolution}"</span> <span className="text-text-3">— {sc.people.policyOwner.title}</span></>
                : <div className="flex flex-wrap items-center gap-3">
                    <span className="text-text-2">Which reading is right?</span>
                    <Button size="sm" variant="primary" onClick={() => setResolved(true)} disabled={!persona.can.sign} disabledReason="Only the policy owner can resolve a difference">{x.right}</Button>
                    <Button size="sm" disabled disabledReason="The source clause says otherwise, so this reading is wrong for this demo">{x.wrong}</Button>
                  </div>}
            </div>
          </div>
        </Card>
      )}

      {r.previews.length > 0 && (
        <Card title="What the engine expects under this card">
          <p className="mb-3 text-[13px] text-text-3">The right answer is worked out in code from the signed card and never reaches the agent.</p>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {r.previews.map((p) => (
              <div key={p.title} className="rounded-lg border border-border p-4">
                <div className="text-[12px] text-text-3">{p.trap}</div>
                <div className="mt-1 text-[13px] font-medium text-text">{p.title}</div>
                <div className="mt-1 text-[13px] text-text-2">{p.description}</div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {p.figure && <span className="font-display text-[20px] font-semibold text-text tnum">{p.figure}</span>}
                  <StatusPill tone="brand">{p.outcome}</StatusPill>
                  {p.action && <span className="text-[13px] text-text-3">{p.action}</span>}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card title="Rule card as code"><CodeBlock code={r.text} caption="Machine-readable rule card (what the test code checks against)" /></Card>

      <Card title="Policy owner's signature" highlight={card.status === "Signed"}>
        {card.status === "Signed" ? (
          <KeyValue items={[
            { k: "Status", v: <StatusPill tone="brand" icon={ShieldCheck}>Signed</StatusPill> },
            { k: "Signed by", v: card.signer },
            { k: "Date", v: new Date(card.signedAt!).toLocaleString("en-US", { timeZone: "America/New_York", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZoneName: "short" }) },
            { k: <Term explain="A fingerprint of the card, its text, the signer and the time. Any change to the card gives a different fingerprint, so nobody can quietly edit a signed card.">Fingerprint (SHA-256)</Term>, v: card.hash ?? "computing…", mono: true },
          ]} />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-xl text-[13px]">{sc.people.policyOwner.name} ({sc.people.policyOwner.title}) signs this card before the run can start. Signing records a fingerprint of the card, the signer and the time.</p>
            <Button variant="primary" icon={PenLine} loading={signing} onClick={sign} disabled={!persona.can.sign || !settled} disabledReason={!persona.can.sign ? "Only the policy owner can sign" : "Resolve the difference above first"}>Sign rule card</Button>
          </div>
        )}
      </Card>
    </div>
  );
}
