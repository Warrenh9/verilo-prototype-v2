import { ReactNode, createContext, useContext, useMemo, useState } from "react";
import { personas, workspaces, type Persona, type PersonaId, type Workspace, type WorkspaceId } from "../data/personas";
import type { Agent } from "../data/agents";
import type { Run } from "../data/runs";
import { scenarioFor, type Scenario } from "../scenarios";
import type { Schedule } from "../scenarios/types";

type Role = Exclude<PersonaId, "vendorAdmin">;

/** Things people change while using a workspace. Kept per workspace so switching back finds them as they were. */
interface WorkspaceData {
  mapping: Record<string, string[]>;
  schedules: Schedule[];
  manualRuns: Run[];
  extraAgents: Agent[];
}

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
  /** Agent id → rule card ids the agent is tested against. */
  mapping: Record<string, string[]>;
  setMapping: (agentId: string, cardIds: string[]) => void;
  schedules: Schedule[];
  setSchedules: (s: Schedule[]) => void;
  /** Runs started by hand from "Test an agent". */
  manualRuns: Run[];
  addManualRun: (r: Run) => void;
}
const Ctx = createContext<AppState | null>(null);

const ROLE_LABEL: Record<Role, [string, string]> = {
  policyOwner: ["Policy owner", "Signs rule cards"],
  modelRisk: ["Model risk reviewer", "Works the review queue"],
  auditor: ["Internal auditor", "Read-only, can re-check records"],
};

function seed(ws: WorkspaceId): WorkspaceData {
  const sc = scenarioFor(ws);
  return { mapping: { ...sc.mapping }, schedules: sc.schedules.map((s) => ({ ...s })), manualRuns: [], extraAgents: [] };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [wsId, setWsId] = useState<WorkspaceId>("tallowood");
  const [role, setRole] = useState<Role>("policyOwner");
  const [presenter, setPresenter] = useState(false);
  const [certifiedV5, setCertifiedV5] = useState(false);
  const [data, setData] = useState<Partial<Record<WorkspaceId, WorkspaceData>>>({});

  const value = useMemo<AppState>(() => {
    const scenario = scenarioFor(wsId);
    const d = data[wsId] ?? seed(wsId);
    const patch = (p: Partial<WorkspaceData>) => setData((all) => ({ ...all, [wsId]: { ...(all[wsId] ?? seed(wsId)), ...p } }));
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
      addManualRun: (r) => patch({ manualRuns: [r, ...d.manualRuns] }),
    };
  }, [wsId, role, presenter, certifiedV5, data]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp outside AppProvider");
  return v;
}

/** Persona menu entries for the current workspace. */
export const roleIds: Role[] = ["policyOwner", "modelRisk", "auditor"];
export const roleLabel = (r: Role, ws: WorkspaceId) => (ws === "tallowood" ? personas[r].role : ROLE_LABEL[r][0]);
export const roleBlurb = (r: Role) => ROLE_LABEL[r][1];
