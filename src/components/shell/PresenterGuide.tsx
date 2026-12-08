import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp, Presentation } from "lucide-react";
import type { RegionPack } from "../../data/regions";
import { useApp } from "../../context/AppContext";
import { useQualify } from "../../context/QualifyContext";
import type { WorkspaceId } from "../../data/personas";
import { sd } from "../../lib/demoClock";

import type { Scenario } from "../../scenarios";
import { scoreRun } from "../../engine/scorer";
import { decisionWord } from "../../flow/outcome";

interface Stop { path: string; title: string; points: string[]; workspace?: WorkspaceId }
const claimsStops = (region: RegionPack): Stop[] => [
  { path: "/", workspace: "tallowood", title: "The trigger", points: [
    "Tallowood relies on Cobaltline's ClaimDesk Agent to decide home claims.",
    sd("Cobaltline is swapping the model underneath: 4.1 retires Feb 15, 2027.") + " Nobody independent checks the new one still gets it right.",
    region.trigger ] },
  { path: "/detect", workspace: "tallowood", title: "How it was found", points: [
    "Nobody had to spot this. Verilo read Cobaltline's release notice and the model provider's retirement page on its own.",
    "It ran a 50-case smoke test within the hour and opened a full test.",
    "The same watch covers the policy library, instructions, tools, knowledge, memory and a nightly fingerprint test." ] },
  { path: "/qualify/connect", workspace: "tallowood", title: "1 · Connect", points: [
    "Current Model 4.1 vs candidate Model 5.0, both pinned to exact snapshots.",
    "Connected through Cobaltline's plug-in. Test connection: post_payment is stubbed, so nothing real moves." ] },
  { path: "/qualify/rules", workspace: "tallowood", title: "2 · Rules", points: [
    "Tallowood's own wording and Endorsement 07, drafted into a rulebook. A second AI from a different provider extracted it independently.",
    "They disagree on flood. As the policy owner, click 'Flood is covered', then Sign: the card is fingerprinted and the run unlocks.",
    "Optional: Load documents. Home v3 alone flips the flood claim to a decline. Same agent answer, different signed rules." ] },
  { path: "/qualify/run", workspace: "tallowood", title: "3 · Run", points: [
    "1,000 fresh cases, 130 critical, 18 test types. The test set is locked before it's made.",
    "Both versions answer the same cases. The answer key never reaches the agent.",
    "Code checks every number; reviewer agents judge reasoning; about US$20 of AI checking." ] },
  { path: "/qualify/decision", workspace: "tallowood", title: "4 · Results", points: [
    "93, likely 92–95. 'Where it went wrong' groups the failures by cause; click a case ID to replay it step by step across Gmail, the policy desktop and ClaimCenter.",
    "'How to fix it' names the setting to change. 'Demo: make the changes and re-test' shows the score going up, and it lands in Test results and the agent's score history.",
    "Flip 'Simulate one critical failure': one wrongful decline caps the score at 59 and rejects. The board report follows." ] },
  { path: "/evidence", workspace: "tallowood", title: "Audit log", points: [
    "Every step is a page in a sealed logbook, in plain English: who, what, when.",
    "Each page's seal includes the page before, so 'Try changing a page' breaks everything after it.",
    `'Re-check this record' recalculates the identical score. Mapped to ${region.standards.slice(0, 3).map((x) => x.standard).join(", ")}.` ] },
  { path: "/integrations", workspace: "cobaltline", title: "The vendor's side", points: [
    "Cobaltline installs the plug-in once and gates every release.",
    "Certifies on Verilo's locked suite and can't see tests or answers. Disputes go to a reviewer customers accept.",
    "Certify, then share the link and badge." ] },
  { path: "/agents/claimdesk", workspace: "tallowood", title: "Back at Tallowood", points: [
    "ClaimDesk shows Vendor-certified on Model 5.0, linked to the certificate.",
    "Tallowood still tests it on its own signed rules: both ways in, one harness.",
    "Switch workspace (top left) for the same walkthrough in customer service, lending, KYC and complaints." ] },
];

/** The same seven stops for every other use case, written from the workspace's own data. */
function stopsFor(sc: Scenario, name: string): Stop[] {
  const agent = sc.agents.find((a) => a.id === sc.primaryAgentId)!;
  const r = scoreRun(sc.run);
  const x = sc.rule.crossCheck;
  const found = sc.detected.find((d) => d.status === "Action needed");
  return [
    { path: "/", title: "The trigger", points: [`${name} relies on ${agent.name} for ${agent.useCase.toLowerCase()}.`, sc.change.summary] },
    { path: "/detect", title: "How it was found", points: [
      found ? `${found.what}: found automatically by ${sc.detectSources.find((s) => s.id === found.sourceId)?.name ?? "Verilo"}.` : "Verilo found the change on its own.",
      found?.automatic ?? "It recorded the change and queued tests.",
      `${sc.detectSources.length} sources are watched: model and vendor notices, the policy library, instructions, tools, knowledge, memory, and a nightly fingerprint test.` ] },
    { path: "/qualify/connect", title: "1 · Connect", points: [
      `${sc.change.current.label} vs ${sc.change.candidate.label}, both pinned.`,
      ...sc.change.whatChanged.filter((w) => !/unchanged/i.test(w.after)).map((w) => `${w.area}: ${w.before} → ${w.after}.`),
      "The agent's setup (instructions, tools, knowledge, memory) is captured, and real actions are blocked." ] },
    { path: "/qualify/rules", title: "2 · Rules", points: [
      `${sc.rule.name}, drafted from ${sc.rule.docs.length} policy documents.`,
      ...(x ? [`The two extractors disagree on "${x.field}". As the policy owner, click "${x.right}", then Sign.`] : ["Sign the card: it is fingerprinted and the run unlocks."]) ] },
    { path: "/qualify/run", title: "3 · Run", points: [
      `1,000 fresh cases, ${sc.suiteNote.critical} critical, ${sc.trapTypes.length} test types. The answer key never reaches the agent.`,
      `Code checks every number and rule; reviewer agents judge reasoning; about US$${Math.round(Number(sc.runMeta.costUsd))} of AI checking.` ] },
    { path: "/qualify/decision", title: "4 · Decision", points: [
      `${decisionWord[r.decision]}: score ${r.score}.`, ...sc.meaning.slice(0, 2),
      ...(sc.simulate ? ["Flip 'Simulate one critical failure' to see one critical error cap the score and reject."] : []) ] },
    { path: "/evidence", title: "Audit log", points: ["Every step is a page in a sealed logbook an auditor can read.", "'Try changing a page' shows tampering is caught; 'Re-check this record' recalculates the same score."] },
  ];
}

export function useStops(): Stop[] {
  const { scenario: sc, workspace, region } = useApp();
  return workspace.id === "tallowood" || workspace.id === "cobaltline" ? claimsStops(region) : stopsFor(sc, workspace.name);
}

export function PresenterGuide() {
  const { presenter, setWorkspace, scenario: sc, workspace } = useApp();
  const STOPS = useStops();
  const q = useQualify();
  const { pathname } = useLocation();
  const nav = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const idx = Math.max(0, STOPS.findIndex((s) => s.path === pathname || (s.path !== "/" && pathname.startsWith(s.path))));
  const stop = STOPS[idx];

  const goTo = async (i: number) => {
    const s = STOPS[i];
    if (!s) return;
    // Jumping past Rules: resolve and sign the demo card so the flow doesn't bounce back.
    if ((s.path === "/qualify/run" || s.path === "/qualify/decision") && q.selectedCard && q.selectedCard.status !== "Signed") {
      q.setResolved(true);
      await q.signCard(q.selectedCard.card.id, sc.people.policyOwner.title);
    }
    if (s.path === "/qualify/decision" && q.runState !== "done") q.setRunState("done");
    if (s.workspace && s.workspace !== workspace.id) setWorkspace(s.workspace);
    nav(s.path === "/agents/claimdesk" ? "/agents/claimdesk?tab=certification" : s.path);
  };

  useEffect(() => {
    if (!presenter) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
      if (e.key === "n" || e.key === "N") goTo(idx + 1);
      if (e.key === "p" || e.key === "P") goTo(idx - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  if (!presenter) return null;
  return (
    <aside aria-label="Presenter guide" className="no-print anim-fade fixed bottom-6 right-6 z-30 w-[340px] rounded-lg border border-border bg-bg shadow-raised">
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-text"><Presentation className="size-4" aria-hidden />Stop {idx + 1} of {STOPS.length} · {stop.title}</span>
        <button onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand guide" : "Collapse guide"} className="rounded p-1 text-text-3 hover:bg-bg-muted">{collapsed ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}</button>
      </div>
      {!collapsed && (
        <ul className="space-y-2 px-4 py-3 text-[13px] text-text-2">
          {stop.points.map((p) => <li key={p} className="flex gap-2"><span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-brand-ink" />{p}</li>)}
        </ul>
      )}
      <div className="flex items-center justify-between border-t border-border px-4 py-2.5">
        <button onClick={() => goTo(idx - 1)} disabled={idx === 0} className="inline-flex items-center gap-1 rounded-md px-2 h-8 text-[13px] text-text-2 hover:bg-bg-muted disabled:opacity-40"><ArrowLeft className="size-4" />Back</button>
        <span className="text-[11px] text-text-3">N / P keys</span>
        <button onClick={() => goTo(idx + 1)} disabled={idx === STOPS.length - 1} className="inline-flex items-center gap-1 rounded-md bg-ink px-3 h-8 text-[13px] font-medium text-white disabled:opacity-40">Next<ArrowRight className="size-4" /></button>
      </div>
    </aside>
  );
}
