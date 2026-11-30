import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BookLock, CircleCheck, CircleX, FileDown, FileJson, Link2, RotateCcw, ShieldCheck } from "lucide-react";
import { Badge, Button, Callout, Card, KeyValue, Mono, PageHeader, SkeletonRows, StatusPill, Switch, Tabs } from "../components/ui";
import { useApp } from "../context/AppContext";
import { buildEvidencePack, downloadJson, replayScoreHash, runInputFor, type EvidencePack } from "../lib/evidencePack";
import { verifyLedger, verifySeed, type EntryCheck, type LedgerEntry } from "../engine/hash";
import { cn } from "../lib/cn";
import { useOutcome, decisionWord } from "../flow/outcome";
import { versionsFor } from "../flow/versions";
import { useQualify } from "../context/QualifyContext";
import { CaseRecords } from "./EvidenceCases";

const TAMPER_INDEX = 4;
const fmt = (iso: string) => new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

interface Replay { chainOk: boolean; firstBroken: number | null; seedOk: boolean; scoreHash: string; identical: boolean }
type P = Record<string, unknown>;
const list = (x: unknown) => (Array.isArray(x) ? x.join(" and ") : String(x ?? ""));

/** Each logbook page in words an auditor can follow. The sealed payload is unchanged; this is only how it is read out. */
function readOut(e: LedgerEntry, pack: EvidencePack, people: string): { title: string; what: string; who: string; recorded: string } {
  const p = e.payload as P;
  switch (e.type) {
    case "Rule card signed": return { title: "The rules were signed", who: String(p.signer),
      what: `${p.signer} signed rule card ${p.ruleCard}. From here the rules can't change without a new signature.`, recorded: "The full text of the signed rule card" };
    case "Seed committed": return { title: "The test set was locked before it was made", who: "Verilo (automatic)",
      what: "Verilo sealed the recipe for the test cases before creating any of them, so nobody could swap in easier cases afterwards.", recorded: "A seal of the test-set recipe. The recipe itself is revealed at the end so the seal can be checked" };
    case "Suite generated": return { title: "The test cases were created", who: "Verilo (automatic)",
      what: `${Number(p.cases).toLocaleString()} fresh cases, ${p.critical} of them critical, covering ${p.trapTypes} kinds of trap.`, recorded: "The number of cases and how they were split" };
    case "Run started": return { title: "Both versions were tested", who: "Verilo (automatic)",
      what: `The current version (${p.current}) and the candidate (${p.candidate}) answered the same cases. Real-world actions were blocked.`, recorded: "Run number and the exact version of each agent" };
    case "Reviewer votes recorded": return { title: "AI reviewers checked the reasoning", who: "AI reviewer panel",
      what: `${Number(p.votes).toLocaleString()} reviews from ${list(p.families)} reviewer agents. ${p.excluded} was left out so the agent's own model family never marks its own work.`, recorded: "Every review and which model family gave it" };
    case "Fairness pairs checked": return { title: "Like cases were checked for like outcomes", who: "Verilo (automatic)",
      what: `${p.pairs} matched pairs where only one protected trait changed (${(p.attributes as string[]).join(", ")}). The outcome changed in ${p.outcomeChanged} of them.`, recorded: "Every pair, both answers and whether the outcome changed" };
    case "Case records sealed": return { title: "Every case was sealed on its own", who: "Verilo (automatic)",
      what: `${p.cases} case records (the case, the right answer, the agent's answer, its tool calls and every review) were each fingerprinted, and the fingerprints rolled up into one seal. Any single case can be proved later without the others.`, recorded: "One seal covering every case record; the records themselves are in Case records" };
    case "Nominated review": return { title: "People settled what the AI reviewers couldn't", who: list(p.reviewers),
      what: `${p.cases} cases went to reviewers ${people} nominated (${list(p.reviewers)}). No Verilo staff were involved.`, recorded: "Each person's decision and when they made it" };
    case "Score computed": return { title: "The score was worked out", who: "Verilo (automatic)",
      what: `Score ${pack.result.score} out of 100: ${decisionWord[pack.result.decision]}. Anyone can recompute it from the pages above and get the same answer.`, recorded: "A seal of every input and the result" };
    default: return { title: e.type, who: "—", what: "", recorded: "" };
  }
}

export function EvidencePage() {
  const nav = useNavigate();
  const { persona, scenario: sc, workspace, agents, region } = useApp();
  const q = useQualify();
  const { simulated } = useOutcome();
  const [pack, setPack] = useState<EvidencePack | null>(null);
  const [tamper, setTamper] = useState(false);
  const [technical, setTechnical] = useState(false);
  const [checks, setChecks] = useState<EntryCheck[] | null>(null);
  const [replay, setReplay] = useState<Replay | null>(null);
  const [replaying, setReplaying] = useState(false);
  const [tab, setTab] = useState<"log" | "cases" | "standards">("log");
  const agent = agents.find((a) => a.id === q.agentId) ?? agents[0];
  const v = versionsFor(sc, agent.id);

  useEffect(() => { setPack(null); buildEvidencePack(sc, simulated).then(setPack); }, [sc, simulated]);

  const tamperedVotes = pack ? Number((pack.ledger[TAMPER_INDEX].payload as P).votes) : 0;
  const ledger: LedgerEntry[] = !pack ? [] : tamper
    ? pack.ledger.map((e) => (e.index === TAMPER_INDEX ? { ...e, payload: { ...(e.payload as object), votes: tamperedVotes - 1 } } : e))
    : pack.ledger;

  useEffect(() => { if (pack) verifyLedger(ledger).then((r) => setChecks(r.checks)); setReplay(null); }, [pack, tamper]); // eslint-disable-line react-hooks/exhaustive-deps

  const runReplay = async () => {
    if (!pack) return;
    setReplaying(true); setReplay(null);
    const [chain, seedOk, scoreHash] = await Promise.all([verifyLedger(ledger), verifySeed(pack.seed, pack.commitment), replayScoreHash(runInputFor(sc, simulated))]);
    await new Promise((r) => setTimeout(r, 900));
    const recorded = (ledger[ledger.length - 1].payload as { scoreHash: string }).scoreHash;
    setReplay({ chainOk: chain.ok, firstBroken: chain.firstBroken, seedOk, scoreHash, identical: chain.ok && scoreHash === recorded });
    setReplaying(false);
  };

  return (
    <>
      <PageHeader title="Audit log" description="A sealed, step-by-step record of every test: who did what, when, and what was recorded. Built so an auditor can follow it and check that nothing was changed afterwards."
        actions={<>
          <Button icon={FileJson} disabled={!pack} onClick={() => pack && downloadJson(`${pack.id}.json`, { record: pack.id, workspace: workspace.name, agent: agent.name, versions: [v.current, v.candidate], ruleCard: sc.rule.name, seed: pack.seed, seedCommitment: pack.commitment, result: pack.result, scoreHash: pack.scoreHash, ledger: pack.ledger })}>Download record (JSON)</Button>
          <Button icon={FileDown} onClick={() => nav("/report")}>Board report</Button>
        </>} />

      <Card className="mb-6">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
          <div><div className="text-[12px] text-text-3">Record</div><Mono className="text-[14px] text-text">{sc.runMeta.evidencePack}</Mono></div>
          <div><div className="text-[12px] text-text-3">What was tested</div><span className="text-[13px] text-text">{agent.name}: {v.current.label} → {v.candidate.label}</span></div>
          <div><div className="text-[12px] text-text-3">Decision</div>{pack ? <StatusPill tone={pack.result.decision === "Reject" ? "danger" : pack.result.decision === "Approve" ? "success" : pack.result.decision === "Insufficient evidence" ? "info" : "warning"}>{decisionWord[pack.result.decision]} · {pack.result.score}</StatusPill> : "…"}</div>
          <div><div className="text-[12px] text-text-3">Sealed</div><span className="text-[13px] text-text">{pack ? fmt(pack.ledger[pack.ledger.length - 1].at) : "…"} · copy sent to {workspace.name}</span></div>
          <div><div className="text-[12px] text-text-3">Stored in</div><span className="text-[13px] text-text">{region.stored}</span></div>
        </div>
      </Card>

      <Tabs className="mb-6" value={tab} onChange={setTab} tabs={[{ key: "log", label: "Logbook" }, { key: "cases", label: "Case records" }, { key: "standards", label: "Standards mapping" }]} />

      {tab === "log" && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_380px]">
          <Card title="The logbook, page by page"
            actions={<div className="flex items-center gap-4"><Switch checked={technical} onChange={setTechnical} label="Show seals" /><Switch checked={tamper} onChange={setTamper} label="Try changing a page" /></div>}>
            {tamper && <div className="mb-4"><Callout tone="danger" title="Demo: page 5 was edited after it was sealed">The number of AI reviews was changed from {tamperedVotes.toLocaleString()} to {(tamperedVotes - 1).toLocaleString()}. Page 5's seal no longer matches, and every page after it is flagged, because each one carries page 5's seal forward.</Callout></div>}
            {!pack || !checks ? <SkeletonRows rows={7} /> : (
              <ol className="relative">
                {ledger.map((e, i) => {
                  const c = checks[i];
                  const r = readOut(e, pack, workspace.name);
                  return (
                    <li key={e.index} className="relative flex gap-4 pb-4 last:pb-0">
                      {i < ledger.length - 1 && <span aria-hidden className={cn("absolute left-[13px] top-7 h-[calc(100%-16px)] w-[2px]", c?.ok && checks[i + 1]?.ok ? "bg-brand" : c?.ok ? "bg-border-strong" : "bg-danger")} />}
                      <span className={cn("relative z-[1] flex size-7 shrink-0 items-center justify-center rounded-full border text-[12px] font-semibold tnum", c?.ok ? "border-brand-border bg-brand-tint text-brand-ink" : "border-[#FECDCA] bg-danger-bg text-danger")}>{i + 1}</span>
                      <div className={cn("min-w-0 flex-1 rounded-lg border p-3", c?.ok ? "border-border" : "border-[#FECDCA] bg-danger-bg/40")}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium text-text">{r.title}</span>
                          {c?.ok ? <StatusPill tone="success" icon={ShieldCheck}>Unchanged since recorded</StatusPill>
                            : <StatusPill tone="danger">{!c?.payloadOk ? "Changed after it was recorded" : "Can't be trusted: an earlier page changed"}</StatusPill>}
                        </div>
                        <p className="mt-1 text-[13px] text-text-2">{r.what}</p>
                        <div className="mt-2 grid grid-cols-[110px_1fr] gap-x-2 gap-y-0.5 text-[12px]">
                          <span className="text-text-3">Who</span><span className="text-text">{r.who}</span>
                          <span className="text-text-3">When</span><span className="text-text">{fmt(e.at)}</span>
                          <span className="text-text-3">What was kept</span><span className="text-text">{r.recorded}</span>
                          {technical && <>
                            <span className="text-text-3">This page's seal</span><Mono className="truncate">{e.payloadHash}</Mono>
                            <span className="text-text-3">Previous seal</span><Mono className="truncate text-text-3">{e.prevHash}</Mono>
                          </>}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>

          <div className="space-y-6">
            <Card title="Re-check this record">
              <p className="mb-3 text-[13px]">Verilo recomputes every seal from what is written on each page, checks the test set really was locked in advance, and recalculates the score from the recorded inputs.</p>
              <Button variant="primary" icon={RotateCcw} loading={replaying} disabled={!pack || !persona.can.replay} onClick={runReplay}>Re-check this record</Button>
              {replay && (
                <ul className="anim-fade mt-4 space-y-2 text-[13px]">
                  <Check ok={replay.chainOk} text={replay.chainOk ? `All ${ledger.length} pages unchanged` : `Page ${replay.firstBroken! + 1} was changed after it was recorded`} />
                  <Check ok={replay.seedOk} text="Test set matches what was locked in advance" />
                  <Check ok={replay.identical} text={replay.identical ? "Score recalculated: exactly the same" : "Score can't be trusted: a page was changed"} />
                  {technical && <li className="rounded-md border border-border bg-bg-subtle p-2"><div className="text-[12px] text-text-3">Recomputed score seal</div><Mono className="break-all text-[11px]">{replay.scoreHash}</Mono></li>}
                </ul>
              )}
            </Card>
            <Card title={<span className="inline-flex items-center gap-2"><BookLock className="size-4" aria-hidden />How the seals work</span>}>
              <div className="space-y-2 text-[13px]">
                <p>Think of a bound logbook with numbered pages. When a page is written, Verilo stamps it with a seal worked out from everything on that page <b>plus the seal of the page before</b>.</p>
                <p>Change one word or number on any page and its seal stops matching. Because every later page carries that seal forward, every page after it is flagged too. Nobody can quietly rewrite one entry, Verilo included, and the copy already sent to {workspace.name} would not match.</p>
                <p className="text-text-3">The seal is a SHA-256 fingerprint: a 64-character code that is always the same for the same content and completely different if anything changes. It is a public standard, so the check doesn't rely on trusting Verilo.</p>
              </div>
            </Card>
            <Card title="How an auditor checks it">
              <ol className="list-decimal space-y-1.5 pl-5 text-[13px]">
                <li>Take the copy {workspace.name} received when the record was sealed, or download it above.</li>
                <li>Click <b>Re-check this record</b>, or run Verilo's open-source checker on the downloaded file.</li>
                <li>Confirm all {ledger.length || 7} pages show <i>Unchanged since recorded</i>.</li>
                <li>Confirm the test set matches what was locked before the cases were made.</li>
                <li>Confirm the recalculated score is exactly the same.</li>
              </ol>
              <p className="mt-2 text-[12px] text-text-3">If anything fails, the log shows the first page that changed.</p>
            </Card>
            {technical && pack && (
              <Card title="Technical detail">
                <KeyValue items={[
                  { k: "Seed seal (before generation)", v: <Mono className="break-all text-[11px]">{pack.commitment}</Mono> },
                  { k: "Revealed seed", v: pack.seed, mono: true },
                  { k: "Score", v: pack.result.capped ? `${pack.result.score} (capped; ${pack.result.rawScore} before the cap)` : `${pack.result.rawScore} (95% CI ${pack.result.ciDetail[0]}–${pack.result.ciDetail[1]})` },
                  { k: "Score seal", v: <Mono className="break-all text-[11px]">{pack.scoreHash}</Mono> },
                ]} />
              </Card>
            )}
          </div>
        </div>
      )}

      {tab === "cases" && (pack ? <CaseRecords pack={pack} ledger={ledger} total={1000} /> : <SkeletonRows rows={6} />)}

      {tab === "standards" && (
        <div className="space-y-6">
          <Callout tone="info">Illustrative mapping of the pages in this record to each standard's requirement areas. Clause-level references are confirmed with your compliance team at onboarding.</Callout>
          {region.standards.map((s) => (
            <Card key={s.standard} title={s.standard} padded={false}>
              <table className="w-full text-[13px]">
                <thead className="bg-bg-subtle text-left text-text-3"><tr><th className="h-10 px-4 font-medium">Requirement area</th><th className="px-4 font-medium">Supporting evidence</th></tr></thead>
                <tbody>
                  {s.items.map((it) => (
                    <tr key={it.topic} className="border-t border-border">
                      <td className="h-11 px-4 text-text">{it.topic}</td>
                      <td className="px-4 py-2"><div className="flex flex-wrap gap-1.5">{it.evidence.map((ev) => <Badge key={ev}><Link2 className="size-3" aria-hidden />{ev}</Badge>)}</div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}

function Check({ ok, text }: { ok: boolean; text: string }) {
  return <li className={cn("flex items-center gap-2", ok ? "text-success" : "text-danger")}>{ok ? <CircleCheck className="size-4" aria-hidden /> : <CircleX className="size-4" aria-hidden />}<span className="font-medium">{text}</span></li>;
}
