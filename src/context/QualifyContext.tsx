import { ReactNode, createContext, useContext, useMemo, useState } from "react";
import type { RuleCard } from "../engine/types";
import { demoRuleCard, RULE_CARD_TEXT } from "../data/policy";
import { hashObject } from "../engine/hash";
import { useApp } from "./AppContext";
import { scenarioFor } from "../scenarios";
import type { WorkspaceId } from "../data/personas";

export interface CardClause { id: string; text: string; source: string; deletedBy?: string; insertedBy?: string }

export interface SignedCard {
  card: RuleCard;
  text: string;
  /** "demo" = the workspace's worked-example card; "loaded" = built from PDFs in this session. */
  origin: "demo" | "loaded";
  status: "Awaiting signature" | "Signed";
  signer?: string;
  signedAt?: string;
  hash?: string;
  extractor: string;
  /** Source clauses shown beside the fields (demo card uses data/policy clauses). */
  clauses?: CardClause[];
  /** Fields the policy owner entered because the parser could not find them. */
  enteredFields?: string[];
}

type RunState = "idle" | "running" | "done";

/** Where one workspace's walkthrough has got to. */
interface FlowState {
  agentId: string;
  connectionTested: boolean;
  cards: SignedCard[];
  selectedCardId: string;
  maxStep: number;
  suiteId: string;
  runState: RunState;
  sealed: boolean;
  resolved: boolean;
  simulate: boolean;
}

interface QualifyState extends Omit<FlowState, "resolved"> {
  setAgentId: (id: string) => void;
  setConnectionTested: (v: boolean) => void;
  selectCard: (id: string) => void;
  addCard: (c: SignedCard) => void;
  signCard: (id: string, signer: string) => Promise<void>;
  selectedCard?: SignedCard;
  setSuiteId: (id: string) => void;
  setRunState: (s: RunState) => void;
  setSealed: (v: boolean) => void;
  setMaxStep: (n: number) => void;
  /** Policy owner has settled the extractors' one difference on the worked-example card. */
  resolved: boolean;
  setResolved: (v: boolean) => void;
  /** Decision page "Simulate one critical failure" switch; drives the board report and audit log too. */
  simulate: boolean;
  setSimulate: (v: boolean) => void;
}

const Ctx = createContext<QualifyState | null>(null);

/** Hash that a policy owner's signature covers: the structured card, its text, signer and time. */
export const signaturePayload = (c: SignedCard, signer: string, signedAt: string) => ({ card: c.card, text: c.text, signer, signedAt });

function initial(ws: WorkspaceId): FlowState {
  const sc = scenarioFor(ws);
  const card: SignedCard = ws === "tallowood" || ws === "cobaltline"
    ? { card: demoRuleCard, text: RULE_CARD_TEXT, origin: "demo", status: "Awaiting signature", extractor: "Extractor A · Family A, cross-checked by Extractor B · Family B" }
    // Non-claims rule cards are shown from the scenario; the engine card object only carries the id and title.
    : { card: { ...demoRuleCard, id: sc.rule.cardId, title: sc.rule.name }, text: sc.rule.text, origin: "demo", status: "Awaiting signature", clauses: sc.rule.clauses,
        extractor: "Extractor A · Family A, cross-checked by Extractor B · Family B" };
  return { agentId: sc.primaryAgentId, connectionTested: false, cards: [card], selectedCardId: card.card.id, maxStep: 0, suiteId: "full", runState: "idle", sealed: false, resolved: false, simulate: false };
}

export function QualifyProvider({ children }: { children: ReactNode }) {
  const { workspace } = useApp();
  const ws = workspace.id;
  const [all, setAll] = useState<Partial<Record<WorkspaceId, FlowState>>>({});

  const value = useMemo<QualifyState>(() => {
    const s = all[ws] ?? initial(ws);
    const patch = (p: Partial<FlowState> | ((s: FlowState) => Partial<FlowState>)) =>
      setAll((a) => { const cur = a[ws] ?? initial(ws); return { ...a, [ws]: { ...cur, ...(typeof p === "function" ? p(cur) : p) } }; });
    return {
      ...s,
      setAgentId: (agentId) => patch({ agentId }),
      setConnectionTested: (connectionTested) => patch({ connectionTested }),
      selectCard: (selectedCardId) => patch({ selectedCardId }),
      setMaxStep: (maxStep) => patch({ maxStep }),
      setSuiteId: (suiteId) => patch({ suiteId }),
      setRunState: (runState) => patch({ runState }),
      setSealed: (sealed) => patch({ sealed }),
      setResolved: (resolved) => patch({ resolved }),
      setSimulate: (simulate) => patch({ simulate }),
      selectedCard: s.cards.find((c) => c.card.id === s.selectedCardId),
      addCard: (c) => patch((cur) => ({ cards: [...cur.cards.filter((x) => x.card.id !== c.card.id || x.origin === "demo"), c], selectedCardId: c.card.id })),
      signCard: async (id, signer) => {
        const c = s.cards.find((x) => x.card.id === id);
        if (!c) return;
        const signedAt = new Date().toISOString();
        const hash = await hashObject(signaturePayload(c, signer, signedAt));
        patch((cur) => ({ cards: cur.cards.map((x) => (x.card.id === id ? { ...x, status: "Signed", signer, signedAt, hash } : x)) }));
      },
    };
  }, [all, ws]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useQualify() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useQualify outside QualifyProvider");
  return v;
}
