export type WorkspaceId = "tallowood" | "saltbush" | "ironbark" | "wattle" | "riverbend" | "cobaltline";
export type PersonaId = "policyOwner" | "modelRisk" | "auditor" | "vendorAdmin";

export interface Persona {
  id: PersonaId;
  role: string;
  name: string; // fictional
  title: string;
  workspace: WorkspaceId;
  blurb: string;
  can: { sign: boolean; review: boolean; runQualification: boolean; replay: boolean; manageIntegrations: boolean; editSettings: boolean };
}

export interface Workspace { id: WorkspaceId; name: string; short: string; kind: string; useCase: string }
/** One fictional customer per use case, each a full walkthrough, plus the vendor's own workspace. */
export const workspaces: Record<WorkspaceId, Workspace> = {
  tallowood: { id: "tallowood", name: "Tallowood Mutual Insurance", short: "TMI", kind: "Insurer", useCase: "Insurance claims" },
  saltbush: { id: "saltbush", name: "Sawgrass Bank", short: "SG", kind: "Retail bank", useCase: "Customer service and hardship" },
  ironbark: { id: "ironbark", name: "Ironwood Bank", short: "IB", kind: "Retail bank", useCase: "Mortgage underwriting" },
  wattle: { id: "wattle", name: "Bluestem Business Bank", short: "BBB", kind: "Business bank", useCase: "KYC and onboarding" },
  riverbend: { id: "riverbend", name: "Riverbend Federal Credit Union", short: "RFCU", kind: "Credit union", useCase: "Complaints handling" },
  cobaltline: { id: "cobaltline", name: "Cobaltline (vendor)", short: "CL", kind: "AI agent vendor", useCase: "Vendor certification" },
};
export const customerWorkspaces: WorkspaceId[] = ["tallowood", "saltbush", "ironbark", "wattle", "riverbend"];

export const personas: Record<PersonaId, Persona> = {
  policyOwner: {
    id: "policyOwner", role: "Claims policy owner", name: "Dana Whitfield", title: "Head of Home Claims, Tallowood Mutual",
    workspace: "tallowood", blurb: "Signs rule cards",
    can: { sign: true, review: false, runQualification: true, replay: true, manageIntegrations: true, editSettings: true },
  },
  modelRisk: {
    id: "modelRisk", role: "Model risk reviewer", name: "Marcus Oyelaran", title: "Model Risk Manager, Tallowood Mutual",
    workspace: "tallowood", blurb: "Works the review queue",
    can: { sign: false, review: true, runQualification: true, replay: true, manageIntegrations: false, editSettings: false },
  },
  auditor: {
    id: "auditor", role: "Internal auditor", name: "Helen Kwok", title: "Senior Internal Auditor, Tallowood Mutual",
    workspace: "tallowood", blurb: "Read-only, can replay evidence",
    can: { sign: false, review: false, runQualification: false, replay: true, manageIntegrations: false, editSettings: false },
  },
  vendorAdmin: {
    id: "vendorAdmin", role: "Vendor admin", name: "Sam Petrakis", title: "Platform Lead, Cobaltline",
    workspace: "cobaltline", blurb: "Cobaltline workspace",
    can: { sign: false, review: false, runQualification: true, replay: true, manageIntegrations: true, editSettings: true },
  },
};
