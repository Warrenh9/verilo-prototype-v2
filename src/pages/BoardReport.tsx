import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import { Button, Logo } from "../components/ui";
import { buildEvidencePack, type EvidencePack } from "../lib/evidencePack";
import { zeroFailureUpperBound } from "../engine/scorer";
import { useQualify } from "../context/QualifyContext";
import { useApp } from "../context/AppContext";
import { decisionWord, useOutcome } from "../flow/outcome";
import { versionsFor } from "../flow/versions";
import { sd } from "../lib/demoClock";

/** One-page, print-styled board report. Use the browser's print dialog to save as PDF. */
export function BoardReport() {
  const nav = useNavigate();
  const q = useQualify();
  const { scenario: sc, workspace, agents, region } = useApp();
  const { findings, simulated, input } = useOutcome();
  const [pack, setPack] = useState<EvidencePack | null>(null);
  useEffect(() => { buildEvidencePack(sc, simulated).then(setPack); }, [sc, simulated]);
  const r = pack?.result;
  const agent = agents.find((a) => a.id === q.agentId) ?? agents.find((a) => a.id === sc.primaryAgentId)!;
  const v = versionsFor(sc, agent.id);

  return (
    <div className="min-h-screen bg-bg-muted py-8 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-4 flex max-w-[794px] justify-between">
        <Button icon={ArrowLeft} onClick={() => nav(-1)}>Back</Button>
        <Button variant="primary" icon={Printer} onClick={() => window.print()}>Print or save as PDF</Button>
      </div>
      <article className="mx-auto max-w-[794px] bg-white p-12 text-[12px] leading-relaxed shadow-raised print:max-w-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between border-b-2 border-ink pb-4">
          <div>
            <Logo size={22} />
            <h1 className="mt-3 text-[20px]">AI agent change: board report</h1>
            <div className="text-text-3">{workspace.name} · {sc.useCase} · prepared {new Date(sd("2026-11-12")).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" })}</div>
          </div>
          <div className="text-right">
            <div className="text-text-3">Independent assurance</div>
            <div className="font-mono text-[11px]">{sc.runMeta.evidencePack}</div>
          </div>
        </header>

        {!r ? <p className="py-8">Preparing…</p> : (
          <>
            <section className="grid grid-cols-[150px_1fr] gap-6 border-b border-border py-5">
              <div className="text-center">
                <div className="font-display text-[56px] font-semibold leading-none text-text">{r.score}</div>
                <div className="text-text-3">{r.capped ? "Capped by a critical error" : `Likely range ${r.displayRange[0]}–${r.displayRange[1]}`}</div>
              </div>
              <div>
                <div className="text-[16px] font-semibold text-text">Decision: {decisionWord[r.decision]}</div>
                <p className="mt-1">{agent.name} ({agent.vendor}) moving from {v.current.label} to {v.candidate.label} ({sc.change.trigger.toLowerCase()}). {sc.change.forced ? `${sc.change.forced.label} ${sc.change.forced.date}; ` : ""}decision due {sc.change.decideBy}.{" "}
                  Tested on {input.pairs.n.toLocaleString()} fresh cases against {workspace.name}'s signed rule card ({sc.rule.name}), current and candidate side by side, with every real-world action blocked.</p>
                {r.decision === "Approve with conditions" && r.conditions.map((c) => <p key={c} className="mt-2 border-l-4 border-warning pl-3 text-text"><b>Condition:</b> {c}</p>)}
              </div>
            </section>

            <section className="grid grid-cols-2 gap-8 border-b border-border py-5">
              <div>
                <h2 className="mb-2 text-[13px]">Pass/fail checks</h2>
                <table className="w-full"><tbody>
                  {r.gates.map((g) => <tr key={g.key} className="border-t border-border"><td className="py-1.5 pr-2">{g.label}</td><td className="py-1.5 text-right font-semibold">{g.pass ? "✓ Pass" : "✗ Fail"}</td></tr>)}
                </tbody></table>
              </div>
              <div>
                <h2 className="mb-2 text-[13px]">Score breakdown (likely range)</h2>
                <table className="w-full tnum"><tbody>
                  {input.subScores.map((s) => <tr key={s.key} className="border-t border-border"><td className="py-1.5 pr-2">{s.label}</td><td className="py-1.5 text-right tnum">{(Number(s.value) * 100).toFixed(1)}% <span className="text-text-3">({(Number(s.ciLow) * 100).toFixed(1)}–{(Number(s.ciHigh) * 100).toFixed(1)}%)</span></td></tr>)}
                </tbody></table>
              </div>
            </section>

            <section className="border-b border-border py-5">
              <h2 className="mb-2 text-[13px]">What this means</h2>
              <ul className="list-disc space-y-1 pl-5">
                {r.capped
                  ? <li><b>Reject.</b> {simulated && sc.simulate ? sc.simulate.reject : `${findings[0]?.finding ?? "Critical error confirmed"}.`} {input.critical.failures === 1 ? "One confirmed critical error caps" : `${input.critical.failures} confirmed critical errors cap`} the score at 59, whatever the other cases show.</li>
                  : <li>No critical errors in {input.critical.n} critical cases. Even at worst, no more than {(zeroFailureUpperBound(input.critical.n) * 100).toFixed(1)}% of critical cases would be wrong.</li>}
                <li>{r.nonInferiority.pass
                  ? <>{v.candidate.label} is at least as good as {v.current.label}{r.nonInferiority.diffPp < 0 ? ", but only just" : ""}: at worst {Math.abs(r.nonInferiority.lowerPp).toFixed(1)} points less accurate, inside the {Math.abs(r.nonInferiority.marginPp).toFixed(1)}-point tolerance.</>
                  : <>{v.candidate.label} could be up to {Math.abs(r.nonInferiority.lowerPp).toFixed(1)} points less accurate than {v.current.label}, beyond the {Math.abs(r.nonInferiority.marginPp).toFixed(1)}-point tolerance.</>}</li>
                {sc.meaning.map((m) => <li key={m}>{m}</li>)}
              </ul>
            </section>

            <section className="border-b border-border py-5">
              <h2 className="mb-2 text-[13px]">Findings (sample cases)</h2>
              <table className="w-full"><thead className="text-left text-text-3"><tr><th className="pb-1 font-medium">Finding</th><th className="pb-1 font-medium">Clause</th><th className="pb-1 font-medium">Impact</th><th className="pb-1 text-right font-medium">Severity</th></tr></thead><tbody>
                {findings.map((x) => <tr key={x.trap} className="border-t border-border align-top"><td className="py-1.5 pr-3">{x.finding}{x.count > 1 && ` (${x.count} cases)`}</td><td className="py-1.5 pr-3 whitespace-nowrap font-mono text-[11px]">{x.clause}</td><td className="py-1.5 pr-3">{x.impact}</td><td className="py-1.5 text-right font-semibold">{x.severity[0].toUpperCase() + x.severity.slice(1)}</td></tr>)}
              </tbody></table>
            </section>

            <footer className="pt-4 text-[11px] text-text-3">
              <p>Score hash <span className="font-mono">{pack!.scoreHash}</span>. Re-checking audit record {pack!.id} reproduces this score exactly.</p>
              <p className="mt-1">Results are measured evidence with a confidence range for model validation, not a certificate of safety or a guarantee. {region.reportLine} {region.hosting}. Demo data — fictional companies.</p>
            </footer>
          </>
        )}
      </article>
    </div>
  );
}
