/**
 * Region and regulation packs. A pack sets where data lives, which standards the audit log maps to,
 * which regulators Detect watches, the rule card templates on offer, and the wording in reports.
 * The United States is the default.
 */
export type RegionId = "us" | "au" | "uk" | "eu";

export interface StandardMap { standard: string; items: { topic: string; evidence: string[] }[] }

export interface RegionPack {
  id: RegionId;
  label: string;
  short: string;
  hosting: string; // "Hosted in …"
  stored: string;
  endpoints: string;
  timeZone: string;
  timeZoneLabel: string;
  regulators: string;
  /** One line for the board report: what the evidence supports. */
  reportLine: string;
  /** The supervisory hook for continuous assurance, shown in the presenter guide and reports. */
  trigger: string;
  standards: StandardMap[];
}

const common: StandardMap[] = [
  { standard: "NIST AI RMF 1.0", items: [
    { topic: "MEASURE 2.3–2.5: performance, validity and reliability are tested and documented", evidence: ["Suite generated", "Score computed"] },
    { topic: "MEASURE 2.11: fairness and bias are evaluated", evidence: ["Fairness pairs checked", "Score computed"] },
    { topic: "MANAGE 4.1: post-deployment monitoring, including third-party changes", evidence: ["Run started (change detected)"] },
  ] },
  { standard: "ISO/IEC 42001", items: [
    { topic: "Verification and validation of AI systems", evidence: ["Suite generated", "Score computed"] },
    { topic: "Documented requirements and change control", evidence: ["Rule card signed", "Run started"] },
  ] },
  { standard: "AIUC-1", items: [
    { topic: "Third-party testing of AI agents", evidence: ["Run started", "Reviewer votes recorded", "Score computed"] },
    { topic: "Adversarial robustness", evidence: ["Suite generated (adversarial traps)"] },
    { topic: "Human oversight of contested outcomes", evidence: ["Nominated review"] },
  ] },
];

export const regions: Record<RegionId, RegionPack> = {
  us: {
    id: "us", label: "United States", short: "US", hosting: "Hosted in the United States", stored: "United States (us-east)", endpoints: "Routed through US endpoints only",
    timeZone: "America/New_York", timeZoneLabel: "Eastern time",
    regulators: "Federal Reserve, OCC, FDIC, CFPB, NCUA, FinCEN, OFAC, NAIC and state insurance departments, NYDFS",
    reportLine: "Prepared as independent validation evidence under SR 11-7 / OCC 2011-12 model risk guidance and the 2023 interagency guidance on third-party relationships.",
    trigger: "SR 11-7 expects independent validation and ongoing monitoring of every model, vendor models included. The NAIC AI bulletin and NYDFS Circular Letter 7 say the same for insurers.",
    standards: [
      { standard: "SR 11-7 / OCC 2011-12 (model risk)", items: [
        { topic: "Independent validation: conceptual soundness and outcomes analysis", evidence: ["Rule card signed", "Suite generated", "Score computed"] },
        { topic: "Ongoing monitoring and re-validation after material change", evidence: ["Run started (change detected)"] },
        { topic: "Vendor models are validated like in-house models", evidence: ["Run started (vendor model change)", "Reviewer votes recorded"] },
      ] },
      { standard: "Interagency third-party risk guidance (2023)", items: [
        { topic: "Ongoing monitoring of third-party changes", evidence: ["Run started (change detected)", "Score computed"] },
      ] },
      { standard: "ECOA / Reg B and UDAAP", items: [
        { topic: "Like applicants get like outcomes (counterfactual testing)", evidence: ["Fairness pairs checked"] },
        { topic: "Specific, accurate reasons for adverse action", evidence: ["Reviewer votes recorded"] },
      ] },
      { standard: "NAIC Model Bulletin on AI (insurers)", items: [
        { topic: "Testing for inaccurate, arbitrary or unfairly discriminatory outcomes", evidence: ["Suite generated", "Fairness pairs checked"] },
        { topic: "Oversight of third-party AI systems", evidence: ["Run started (vendor model change)"] },
      ] },
      ...common,
    ],
  },
  au: {
    id: "au", label: "Australia", short: "AU", hosting: "Hosted in Australia", stored: "Australia (Sydney)", endpoints: "Routed through Australian endpoints only",
    timeZone: "Australia/Sydney", timeZoneLabel: "Sydney time",
    regulators: "APRA, ASIC, AUSTRAC, AFCA, OAIC",
    reportLine: "Prepared as assurance evidence for APRA CPS 230 (operational risk and material service providers).",
    trigger: "APRA expects continuous assurance over AI used in material processes, not point-in-time samples.",
    standards: [
      { standard: "APRA CPS 230", items: [
        { topic: "Management of material service providers", evidence: ["Run started (vendor model change)", "Score computed"] },
        { topic: "Operational risk controls and testing", evidence: ["Seed committed", "Reviewer votes recorded", "Nominated review"] },
      ] },
      { standard: "ASIC RG 271 / design and distribution", items: [{ topic: "Fair, timely customer outcomes", evidence: ["Suite generated", "Score computed"] }] },
      ...common,
    ],
  },
  uk: {
    id: "uk", label: "United Kingdom", short: "UK", hosting: "Hosted in the United Kingdom", stored: "United Kingdom (London)", endpoints: "Routed through UK endpoints only",
    timeZone: "Europe/London", timeZoneLabel: "UK time",
    regulators: "PRA, FCA, ICO, Financial Ombudsman Service",
    reportLine: "Prepared as model validation evidence under PRA SS1/23 and to evidence good outcomes under the FCA Consumer Duty.",
    trigger: "PRA SS1/23 expects independent validation of every model, AI and vendor models included; the Consumer Duty expects firms to evidence good outcomes.",
    standards: [
      { standard: "PRA SS1/23 (model risk)", items: [
        { topic: "Independent validation and performance monitoring", evidence: ["Suite generated", "Score computed"] },
        { topic: "Post-model adjustments and change control", evidence: ["Run started (change detected)"] },
      ] },
      { standard: "FCA Consumer Duty", items: [{ topic: "Monitoring outcomes, including for groups of customers", evidence: ["Score computed", "Fairness pairs checked"] }] },
      ...common,
    ],
  },
  eu: {
    id: "eu", label: "European Union", short: "EU", hosting: "Hosted in the European Union", stored: "European Union (Frankfurt)", endpoints: "Routed through EU endpoints only",
    timeZone: "Europe/Berlin", timeZoneLabel: "Central European time",
    regulators: "EU AI Office, EBA, EIOPA, national competent authorities",
    reportLine: "Prepared as testing and accuracy evidence for EU AI Act high-risk obligations (Articles 9, 15 and 17) and DORA third-party oversight.",
    trigger: "The EU AI Act treats credit scoring and life and health insurance pricing as high-risk: testing, accuracy and post-market monitoring must be documented.",
    standards: [
      { standard: "EU AI Act (high-risk systems)", items: [
        { topic: "Art. 9 risk management: testing against defined metrics", evidence: ["Rule card signed", "Score computed"] },
        { topic: "Art. 15 accuracy, robustness and cybersecurity", evidence: ["Suite generated (adversarial traps)", "Score computed"] },
        { topic: "Art. 72 post-market monitoring", evidence: ["Run started (change detected)"] },
      ] },
      { standard: "DORA (ICT third-party risk)", items: [{ topic: "Monitoring of ICT third-party service changes", evidence: ["Run started (vendor model change)"] }] },
      ...common,
    ],
  },
};

export const regionIds: RegionId[] = ["us", "au", "uk", "eu"];
