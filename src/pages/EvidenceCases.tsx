import { useState } from "react";
import { CheckCircle2, Download, ShieldCheck, XCircle } from "lucide-react";
import { Button, Card, Drawer, Mono, StatusPill, Switch } from "../components/ui";
import { leafHash, merkleProof, verifyLedger, walkProof, type LedgerEntry } from "../engine/hash";
import type { CaseRecord, EvidencePack } from "../lib/evidencePack";
import { cn } from "../lib/cn";

interface Proof { leafOk: boolean; steps: number; reached: string; rootOk: boolean; chainOk: boolean; page: number; leaf: string }
const short = (h: string) => `${h.slice(0, 10)}…${h.slice(-6)}`;

function download(name: string, data: unknown) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  a.download = name; a.click(); URL.revokeObjectURL(a.href);
}

/** Every case as its own sealed record. An auditor picks one and proves it against the logbook. */
export function CaseRecords({ pack, ledger, total }: { pack: EvidencePack; ledger: LedgerEntry[]; total: number }) {
  const [open, setOpen] = useState<number | null>(null);
  const sealPage = ledger.findIndex((e) => e.type === "Case records sealed");
  return (
    <>
      <Card title="Case records" padded={false}
        actions={<span className="text-[12px] text-text-3">{pack.cases.length} sample cases shown · production seals all {total.toLocaleString()}</span>}>
        <p className="px-4 pt-3 text-[13px] text-text-3">Each case is its own sealed record: the case, the right answer, the agent's answer, every tool call and every review. All of them roll up into one seal on logbook page {sealPage + 1}, so any single case can be proved on its own without handing over the rest.</p>
        <table className="mt-3 w-full text-[13px]">
          <thead className="bg-bg-subtle text-left text-text-3"><tr><th className="h-10 px-4 font-medium">Case</th><th className="px-4 font-medium">What it tests</th><th className="px-4 font-medium">Outcome</th><th className="px-4 font-medium">Seal</th><th /></tr></thead>
          <tbody>
            {pack.cases.map((c, i) => (
              <tr key={c.id} onClick={() => setOpen(i)} className="cursor-pointer border-t border-border hover:bg-bg-subtle">
                <td className="h-12 px-4"><Mono>{c.id}</Mono></td>
                <td className="px-4 text-text">{c.title}</td>
                <td className="px-4"><StatusPill tone={c.outcome === "Pass" ? "success" : c.outcome === "Fail" ? "danger" : "warning"}>{c.outcome}</StatusPill></td>
                <td className="px-4"><Mono className="text-text-3">{short(pack.leaves[i])}</Mono></td>
                <td className="px-4 text-right"><span className="text-[12px] font-medium text-brand-ink">Open and prove →</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      {open !== null && <CaseDrawer pack={pack} ledger={ledger} index={open} sealPage={sealPage} onClose={() => setOpen(null)} />}
    </>
  );
}

function CaseDrawer({ pack, ledger, index, sealPage, onClose }: { pack: EvidencePack; ledger: LedgerEntry[]; index: number; sealPage: number; onClose: () => void }) {
  const original = pack.cases[index];
  const [edit, setEdit] = useState(false);
  const [proof, setProof] = useState<Proof | null>(null);
  const [busy, setBusy] = useState(false);
  const c: CaseRecord = edit ? { ...original, agentAnswer: original.rightAnswer === original.agentAnswer ? `${original.agentAnswer} (edited)` : original.rightAnswer } : original;
  const steps = merkleProof(pack.tree, index);

  const prove = async () => {
    setBusy(true); setProof(null);
    const leaf = await leafHash(c);
    const path = await walkProof(leaf, steps);
    const sealed = (ledger[sealPage].payload as { caseRoot: string }).caseRoot;
    const chain = await verifyLedger(ledger);
    await new Promise((r) => setTimeout(r, 700));
    setProof({ leaf, leafOk: leaf === pack.leaves[index], steps: steps.length, reached: path[path.length - 1], rootOk: path[path.length - 1] === sealed, chainOk: chain.ok, page: sealPage + 1 });
    setBusy(false);
  };
  const ok = proof && proof.leafOk && proof.rootOk && proof.chainOk;

  return (
    <Drawer open onClose={onClose} title={`Case ${c.id}`} subtitle={<StatusPill tone={c.outcome === "Pass" ? "success" : c.outcome === "Fail" ? "danger" : "warning"}>{c.outcome}</StatusPill>} width={720}>
      <div className="space-y-5 text-[13px]">
        <Section title="The case">{c.title}. {c.case}</Section>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Section title="The right answer">{c.rightAnswer}<div className="mt-1 text-[12px] text-text-3">{c.howWorkedOut}</div></Section>
          <Section title="The agent's answer" warn={edit}>{c.agentAnswer}<div className="mt-1 text-[12px] text-text-3">{c.agentExplanation}</div></Section>
        </div>
        <Section title="Tool calls the agent made">
          <ul className="space-y-1">{c.toolCalls.map((t) => <li key={t.tool}><Mono>{t.tool}</Mono> <span className="text-text-3">· {t.result}</span></li>)}</ul>
        </Section>
        <Section title="AI reviews">
          <ul className="space-y-1">{c.aiReviews.map((v, i) => <li key={i}><span className={v.verdict === "Agrees" ? "text-success" : "text-danger"}>{v.verdict}</span> · {v.reviewer}: {v.reason} <span className="text-text-3">(clause {v.clause})</span></li>)}</ul>
        </Section>
        <Section title="Human review">{c.humanReview}</Section>

        <div className="rounded-lg border border-border p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="font-medium text-text">Prove this case is the one that was sealed</div>
            <Switch checked={edit} onChange={(v) => { setEdit(v); setProof(null); }} label="Try editing the agent's answer" />
          </div>
          <p className="mt-1 text-[12px] text-text-3">Recomputes this case's fingerprint, combines it with {steps.length} neighboring fingerprints up the case tree, and checks the result matches the seal on logbook page {sealPage + 1}. Works offline with the free verifier, without trusting Verilo.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button variant="primary" icon={ShieldCheck} loading={busy} onClick={prove}>Prove this case</Button>
            <Button icon={Download} onClick={() => download(`${c.id}-proof.json`, { record: pack.id, case: c, proof: steps, caseRoot: pack.caseRoot, logbookPage: sealPage + 1, logbookSeal: ledger[sealPage].hash })}>Download case and proof</Button>
          </div>
          {proof && (
            <ol className="mt-4 space-y-2">
              <Step ok={proof.leafOk} text={proof.leafOk ? `The case record's fingerprint matches what was sealed (${short(proof.leaf)}).` : "The case record has been changed: its fingerprint no longer matches what was sealed."} />
              <Step ok={proof.rootOk} text={proof.rootOk ? `Combined with ${proof.steps} neighboring fingerprints, it reaches the sealed case-tree root (${short(proof.reached)}).` : `It reaches ${short(proof.reached)}, which is not the sealed root. This case is not part of the record as sealed.`} />
              <Step ok={proof.chainOk} text={proof.chainOk ? `Logbook page ${proof.page}, which holds that root, is intact and chained to every page before and after it.` : "The logbook chain itself is broken."} />
              <li className={cn("mt-2 rounded-md p-3 font-medium", ok ? "bg-success-bg text-success" : "bg-danger-bg text-danger")}>
                {ok ? "Proved: this is exactly the case that was tested and sealed, unchanged." : "Not proved: what you're looking at differs from what was sealed."}
              </li>
            </ol>
          )}
        </div>
      </div>
    </Drawer>
  );
}

function Section({ title, children, warn }: { title: string; children: React.ReactNode; warn?: boolean }) {
  return <section className={cn("rounded-lg border p-3", warn ? "border-[#FECDCA] bg-danger-bg/40" : "border-border")}><h3 className="mb-1 text-[12px] font-medium text-text-3">{title}</h3><div className="text-text">{children}</div></section>;
}
function Step({ ok, text }: { ok: boolean; text: string }) {
  return <li className="flex gap-2">{ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> : <XCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />}<span className="text-text-2">{text}</span></li>;
}
