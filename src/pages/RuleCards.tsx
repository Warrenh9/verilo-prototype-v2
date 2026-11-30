import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, FileUp, FolderSync, PenLine, ScrollText, ShieldCheck, Sparkles } from "lucide-react";
import { Button, Card, CodeBlock, DataTable, Drawer, KeyValue, Mono, PageHeader, useToast } from "../components/ui";
import { DecisionPill } from "../components/domain";
import { useQualify } from "../context/QualifyContext";
import { useApp } from "../context/AppContext";
import { cn } from "../lib/cn";

interface Row { id: string; name: string; version: string; status: string; signer: string; date: string; text?: string; hash?: string; superseded?: boolean; walkthrough?: boolean }
const day = (iso?: string) => (iso ? new Date(iso).toLocaleDateString("en-AU", { timeZone: "Australia/Sydney", day: "numeric", month: "short", year: "numeric" }) : "—");

export function RuleCardsPage() {
  const nav = useNavigate();
  const toast = useToast();
  const { cards } = useQualify();
  const { scenario: sc, agents, mapping, setMapping, persona } = useApp();
  const [open, setOpen] = useState<Row | null>(null);
  const demo = cards.find((c) => c.origin === "demo");
  const policy = sc.detectSources.find((s) => s.id === "policy");

  const loaded: Row[] = cards.filter((c) => c.origin === "loaded").map((c) => ({
    id: c.card.id, name: `${c.card.title} (from documents)`, version: "draft", status: c.status, signer: c.signer ?? "—", date: day(c.signedAt), text: c.text, hash: c.hash,
  }));
  const rows: Row[] = [...loaded, ...sc.ruleLibrary.map((r): Row => {
    if (r.name === sc.rule.name && demo) return { ...r, status: demo.status, signer: demo.signer ?? "—", date: day(demo.signedAt), text: demo.text, hash: demo.hash, walkthrough: true };
    return { ...r, status: r.signer === "—" ? (r.version.startsWith("0.") ? "Draft" : "Awaiting signature") : "Signed" };
  })];
  const usedBy = (id: string) => agents.filter((a) => (mapping[a.id] ?? []).includes(id));
  const canMap = persona.can.sign || persona.can.manageIntegrations;

  return (
    <>
      <PageHeader title="Create rule cards" description="Your policies turned into rules code can check. Drafted by AI straight from your policy library, cross-checked by a second AI from a different provider, and signed by the policy owner."
        actions={<Button variant="primary" icon={FileUp} onClick={() => nav("/qualify/rules")}>Create from documents</Button>} />

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-4">
        <Step n={1} icon={FolderSync} title="Link your policy library" body={policy ? `${policy.name}, read-only. Checked ${policy.frequency.toLowerCase()} for new versions.` : "SharePoint, Google Drive or Confluence, read-only."} />
        <Step n={2} icon={Sparkles} title="AI drafts the card" body="Each rule is linked to the clause it came from, so you can see where every number and condition comes from." />
        <Step n={3} icon={ScrollText} title="A second AI cross-checks" body="A different provider extracts the same rules on its own. Any difference is shown to you to settle." />
        <Step n={4} icon={PenLine} title="The policy owner signs" body="Signing fingerprints the card. Testing only runs against signed cards, and any edit needs a new signature." />
      </div>

      <Card padded={false}>
        <DataTable<Row> rows={rows} rowKey={(r) => r.id} onRowClick={(r) => setOpen(r)}
          filters={[{ key: "status", label: "Status", options: ["Signed", "Awaiting signature", "Draft"], get: (r) => r.status }]}
          columns={[
            { key: "name", header: "Rule card", sortValue: (r) => r.name, render: (r) => <span className="font-medium text-text">{r.name}{r.superseded && <span className="ml-2 font-normal text-text-3">superseded</span>}</span> },
            { key: "version", header: "Version", render: (r) => <Mono>{r.version}</Mono> },
            { key: "status", header: "Status", render: (r) => <DecisionPill label={r.status} /> },
            { key: "signer", header: "Signed by", render: (r) => r.signer },
            { key: "date", header: "Date", render: (r) => r.date },
            { key: "agents", header: "Agents tested against it", render: (r) => { const a = usedBy(r.id); return a.length ? a.map((x) => x.name).join(", ") : <span className="text-text-3">—</span>; } },
          ]} />
      </Card>

      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.name ?? ""} subtitle={open && <DecisionPill label={open.status} />} width={720}>
        {open && (
          <div className="space-y-5">
            <KeyValue items={[{ k: "Version", v: open.version, mono: true }, { k: "Signed by", v: open.signer }, { k: "Date", v: open.date }, ...(open.hash ? [{ k: "Fingerprint (SHA-256)", v: open.hash, mono: true }] : [])]} />
            {open.walkthrough && open.status !== "Signed" && <Button variant="primary" icon={PenLine} onClick={() => nav("/qualify/rules")}>Review and sign</Button>}
            <section>
              <h3 className="mb-2 text-[13px] text-text-3">Agents tested against this card</h3>
              <ul className="space-y-2">
                {agents.filter((a) => !a.sandbox).map((a) => {
                  const on = (mapping[a.id] ?? []).includes(open.id);
                  return (
                    <li key={a.id}>
                      <button role="checkbox" aria-checked={on} disabled={!canMap || open.superseded}
                        onClick={() => { const cur = mapping[a.id] ?? []; setMapping(a.id, on ? cur.filter((x) => x !== open.id) : [...cur, open.id]); toast({ tone: "success", title: on ? "Removed" : "Mapped", body: `${a.name} ${on ? "is no longer" : "is now"} tested against ${open.name}` }); }}
                        className={cn("flex w-full items-center gap-3 rounded-lg border px-4 py-2.5 text-left text-[13px]", on ? "border-ink ring-1 ring-ink" : "border-border hover:bg-bg-muted", (!canMap || open.superseded) && "cursor-not-allowed opacity-60")}>
                        <span className={cn("flex size-4 shrink-0 items-center justify-center rounded border", on ? "border-ink bg-ink text-white" : "border-border-strong")} aria-hidden>{on && <Check className="size-3" />}</span>
                        <span className="flex-1 text-text">{a.name}</span><span className="text-text-3">{a.useCase}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {open.superseded && <p className="mt-2 text-[12px] text-text-3">Superseded cards can't be mapped. Kept for the audit log.</p>}
            </section>
            {open.text ? <CodeBlock code={open.text} caption={open.status === "Signed" ? "Signed rule card" : "Rule card awaiting signature"} />
              : <p className="flex items-center gap-2 text-[13px] text-text-3"><ShieldCheck className="size-4" aria-hidden />Full card text is shown for the card used in this workspace's walkthrough.</p>}
          </div>
        )}
      </Drawer>
    </>
  );
}

function Step({ n, icon: Icon, title, body }: { n: number; icon: typeof FileUp; title: string; body: string }) {
  return (
    <div className="rounded-lg border border-border bg-bg p-4">
      <div className="flex items-center gap-2 text-[14px] font-semibold text-text"><span className="flex size-6 items-center justify-center rounded-full bg-brand-tint text-[12px] text-brand-ink tnum">{n}</span><Icon className="size-4 text-text-3" aria-hidden />{title}</div>
      <p className="mt-1.5 text-[13px] text-text-3">{body}</p>
    </div>
  );
}
