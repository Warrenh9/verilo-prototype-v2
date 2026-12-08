import { ReactNode, createContext, useContext, useMemo, useState } from "react";
import { personas, workspaces, type Persona, type PersonaId, type Workspace, type WorkspaceId } from "../data/personas";
import type { Agent } from "../data/agents";
import type { Run } from "../data/runs";
import { scenarioFor, type Scenario } from "../scenarios";
import type { Schedule } from "../scenarios/types";
import { regions, type RegionId, type RegionPack } from "../data/regions";
import { defaultAppetite, defaultRegister, seedDecisions, type Appetite, type DecisionItem, type RegisterEntry, type Tier } from "../data/governance";
import { sd } from "../lib/demoClock";

type Role = Exclude<PersonaId, "vendorAdmin">;

/** Things people change while using a workspace. Kept per workspace so switching back finds them as they were. */
interface WorkspaceData {
  mapping: Record<string, string[]>;
  schedules: Schedule[];
  manualRuns: Run[];
  extraAgents: Agent[];
  register: Record<string, RegisterEntry>;
  decisions: DecisionItem[];
}

export interface GovEvent { at: string; who: string; text: string }
export interface AppetiteState { values: Record<Tier, Appetite>; signedBy: string; signedAt: string; pending?: { values: Record<Tier, Appetite>; by: string } }

interface AppState {
  persona: Persona;
  setPersona: (id: PersonaId) => void;
  workspace: Workspace;
  setWorkspace: (id: WorkspaceId) => void;
  /** The worked example behind the current workspace. */
  scenario: Scenario;
  presenter: boolean;
  setPresenter: (v: boolean) => void;
  /** Set when Cobaltline completes certification of ClaimDesk Model 5.0 in the vendor flow. */
  certifiedV5: boolean;
  setCertifiedV5: (v: boolean) => void;
  /** This workspace's agents: the worked example plus any connected through the direct-connect wizard. */
  agents: Agent[];
  addAgent: (a: Agent) => void;
  /** Agent id → rulebook ids the agent is tested against. */
  mapping: Record<string, string[]>;
  setMapping: (agentId: string, cardIds: string[]) => void;
  schedules: Schedule[];
  setSchedules: (s: Schedule[]) => void;
  /** Runs started by hand from "Test an agent". */
  manualRuns: Run[];
  addManualRun: (r: Run) => void;
  /** Region and regulation pack: hosting, standards, regulators, templates and report wording. */
  region: RegionPack;
  setRegion: (id: RegionId) => void;
  /** AI register entries for this workspace's agents (risk tier, accountable executive). */
  register: Record<string, RegisterEntry>;
  setRegisterEntry: (agentId: string, e: Partial<RegisterEntry>) => void;
  /** Risk appetite: thresholds per tier, signed off and logged. */
  appetite: AppetiteState;
  proposeAppetite: (v: Record<Tier, Appetite> | undefined) => void;
  signAppetite: () => void;
  /** Decisions, conditions, exceptions and risk acceptances in this workspace. */
  decisions: DecisionItem[];
  addDecision: (d: DecisionItem) => void;
  updateDecision: (id: string, p: Partial<DecisionItem>) => void;
  /** Governance activity (register, appetite, decisions, exports), newest first. */
  govLog: GovEvent[];
  logGov: (text: string) => void;
}
const Ctx = createContext<AppState | null>(null);

const ROLE_LABEL: Record<Role, [string, string]> = {
  policyOwner: ["Policy owner", "Signs rulebooks · starts on To do"],
  modelRisk: ["Model risk reviewer", "Works the review queue · starts on Human review"],
  auditor: ["Internal auditor", "Read-only · starts on Evidence"],
};

function seed(ws: WorkspaceId): WorkspaceData {
  const sc = scenarioFor(ws);
  return { mapping: { ...sc.mapping }, schedules: sc.schedules.map((s) => ({ ...s })), manualRuns: [], extraAgents: [], register: defaultRegister(sc, sc.agents), decisions: seedDecisions(sc) };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [wsId, setWsId] = useState<WorkspaceId>("tallowood");
  const [role, setRole] = useState<Role>("policyOwner");
  const [presenter, setPresenter] = useState(false);
  const [certifiedV5, setCertifiedV5] = useState(false);
  const [data, setData] = useState<Partial<Record<WorkspaceId, WorkspaceData>>>({});
  const [regionId, setRegionId] = useState<RegionId>("us");
  const [appetite, setAppetite] = useState<AppetiteState>({ values: defaultAppetite, signedBy: "Chief Risk Officer", signedAt: sd("Oct 1, 2026") });
  const [govLog, setGovLog] = useState<GovEvent[]>([]);

  const value = useMemo<AppState>(() => {
    const scenario = scenarioFor(wsId);
    const d = data[wsId] ?? seed(wsId);
    const patch = (p: Partial<WorkspaceData>) => setData((all) => ({ ...all, [wsId]: { ...(all[wsId] ?? seed(wsId)), ...p } }));
    /** Functional update so several changes in one click all land. */
    const patchWith = (f: (cur: WorkspaceData) => Partial<WorkspaceData>) => setData((all) => { const cur = all[wsId] ?? seed(wsId); return { ...all, [wsId]: { ...cur, ...f(cur) } }; });
    const persona: Persona = wsId === "cobaltline"
      ? personas.vendorAdmin
      : {
          ...personas[role],
          ...scenario.people[role],
          workspace: wsId,
          role: wsId === "tallowood" ? personas[role].role : ROLE_LABEL[role][0],
          blurb: ROLE_LABEL[role][1],
        };
    const base = wsId === "cobaltline" ? scenario.agents.filter((a) => a.vendor === "Cobaltline") : scenario.agents;
    return {
      persona,
      setPersona: (id) => { if (id === "vendorAdmin") setWsId("cobaltline"); else { setRole(id); if (wsId === "cobaltline") setWsId("tallowood"); } },
      workspace: workspaces[wsId],
      setWorkspace: setWsId,
      scenario,
      presenter, setPresenter,
      certifiedV5, setCertifiedV5,
      agents: [...base, ...d.extraAgents],
      addAgent: (a) => patch({ extraAgents: [...d.extraAgents.filter((x) => x.id !== a.id), { ...a, workspace: wsId }] }),
      mapping: d.mapping,
      setMapping: (agentId, cardIds) => patch({ mapping: { ...d.mapping, [agentId]: cardIds } }),
      schedules: d.schedules,
      setSchedules: (schedules) => patch({ schedules }),
      manualRuns: d.manualRuns,
      addManualRun: (r) => patchWith((cur) => ({ manualRuns: [r, ...cur.manualRuns] })),
      region: regions[regionId],
      setRegion: (id) => { setRegionId(id); log(`Region and regulation pack set to ${regions[id].label}`); },
      register: { ...defaultRegister(scenario, d.extraAgents), ...d.register },
      setRegisterEntry: (agentId, e) => {
        const cur = d.register[agentId] ?? defaultRegister(scenario, d.extraAgents)[agentId];
        patch({ register: { ...d.register, [agentId]: { ...cur, ...e } } });
        if (e.tier) log(`Risk tier for ${[...base, ...d.extraAgents].find((a) => a.id === agentId)?.name ?? agentId} set to Tier ${e.tier}`);
      },
      appetite,
      proposeAppetite: (v) => { setAppetite((a) => ({ ...a, pending: v ? { values: v, by: persona.name } : undefined })); if (v) log("Risk appetite change proposed"); },
      signAppetite: () => { setAppetite((a) => (a.pending ? { values: a.pending.values, signedBy: persona.title, signedAt: stamp() } : a)); log("Risk appetite thresholds changed and signed off"); },
      decisions: d.decisions,
      addDecision: (x) => { patchWith((cur) => ({ decisions: [x, ...cur.decisions.filter((y) => y.id !== x.id)] })); log(`${x.kind} recorded for ${x.agent}: ${x.title}`); },
      updateDecision: (id, p) => { patchWith((cur) => ({ decisions: cur.decisions.map((x) => (x.id === id ? { ...x, ...p } : x)) })); if (p.status) log(`${d.decisions.find((x) => x.id === id)?.kind ?? "Item"} marked ${p.status}`); },
      govLog,
      logGov: log,
    };
    function log(text: string) { setGovLog((l) => [{ at: stamp(), who: persona.name, text }, ...l]); }
  }, [wsId, role, presenter, certifiedV5, data, regionId, appetite, govLog]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

const stamp = () => new Date().toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp outside AppProvider");
  return v;
}

/** Persona menu entries for the current workspace. */
export const roleIds: Role[] = ["policyOwner", "modelRisk", "auditor"];
export const roleLabel = (r: Role, ws: WorkspaceId) => (ws === "tallowood" ? personas[r].role : ROLE_LABEL[r][0]);
export const roleBlurb = (r: Role) => ROLE_LABEL[r][1];
