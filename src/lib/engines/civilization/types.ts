/**
 * Civilization Runtime V2 — shared types.
 *
 * Every civilization state variable is a DIMENSIONLESS INDEX on [0, 1]
 * (0 = lowest level representable in the model, 1 = highest). One step is an
 * abstract time unit. Nothing here is a measurement of any real society.
 */
import type { Bilingual } from "@/lib/i18n";

export interface CivilizationState {
  population: number;
  availableResources: number;
  productiveCapacity: number;
  economicOutput: number;
  knowledgeStock: number;
  innovation: number;
  institutionalCapacity: number;
  inequality: number;
  socialTrust: number;
  socialPressure: number;
  publicWellbeing: number;
  powerConcentration: number;
  informationConcentration: number;
  technologyAccessibility: number;
}
export type StateKey = keyof CivilizationState;

export const STATE_KEYS: StateKey[] = [
  "population", "availableResources", "productiveCapacity", "economicOutput", "knowledgeStock", "innovation", "institutionalCapacity",
  "inequality", "socialTrust", "socialPressure", "publicWellbeing", "powerConcentration", "informationConcentration", "technologyAccessibility",
];

export const STATE_LABELS: Record<StateKey, Bilingual> = {
  population: { zh: "人口", en: "Population" },
  availableResources: { zh: "可用资源", en: "Available resources" },
  productiveCapacity: { zh: "生产能力", en: "Productive capacity" },
  economicOutput: { zh: "经济产出", en: "Economic output" },
  knowledgeStock: { zh: "知识存量", en: "Knowledge stock" },
  innovation: { zh: "创新", en: "Innovation" },
  institutionalCapacity: { zh: "制度能力", en: "Institutional capacity" },
  inequality: { zh: "不平等（基尼）", en: "Inequality (Gini)" },
  socialTrust: { zh: "社会信任", en: "Social trust" },
  socialPressure: { zh: "社会压力", en: "Social pressure" },
  publicWellbeing: { zh: "公共福祉指数", en: "Public wellbeing index" },
  powerConcentration: { zh: "权力集中度", en: "Power concentration" },
  informationConcentration: { zh: "信息集中度", en: "Information concentration" },
  technologyAccessibility: { zh: "技术可及性", en: "Technology accessibility" },
};

export interface Environment {
  resourceCapacity: number; // [0.2, 1]
  resourceRegeneration: number; // [0, 0.3]
  environmentalVolatility: number; // [0, 1]
  externalShockMagnitude: number; // [0, 1]
  knowledgeDiffusion: number; // [0, 0.05]
  technologicalOpportunity: number; // [0, 1]
}
export const ENV_KEYS: (keyof Environment)[] = ["resourceCapacity", "resourceRegeneration", "environmentalVolatility", "externalShockMagnitude", "knowledgeDiffusion", "technologicalOpportunity"];
export const ENV_RANGES: Record<keyof Environment, [number, number]> = {
  resourceCapacity: [0.2, 1], resourceRegeneration: [0, 0.3], environmentalVolatility: [0, 1], externalShockMagnitude: [0, 1], knowledgeDiffusion: [0, 0.05], technologicalOpportunity: [0, 1],
};
export const ENV_LABELS: Record<keyof Environment, Bilingual> = {
  resourceCapacity: { zh: "资源容量", en: "Resource capacity" },
  resourceRegeneration: { zh: "资源再生率", en: "Resource regeneration" },
  environmentalVolatility: { zh: "环境波动", en: "Environmental volatility" },
  externalShockMagnitude: { zh: "外部冲击强度", en: "External shock magnitude" },
  knowledgeDiffusion: { zh: "外部知识扩散", en: "Knowledge diffusion" },
  technologicalOpportunity: { zh: "技术机会", en: "Technological opportunity" },
};

/**
 * Policy = shares of the public budget allocated to eight categories (sum to 1).
 * In the integrated simulation the Policy is NOT set directly: it is the OUTPUT of
 * the collective decision mechanism applied to stakeholder preferences.
 */
export interface Policy {
  innovationInvestment: number;
  publicInfrastructure: number;
  resourceManagement: number;
  institutionalAdaptation: number;
  redistribution: number;
  educationInvestment: number;
  informationAccessibility: number;
  oversightInvestment: number;
}
export type PolicyKey = keyof Policy;
export const POLICY_KEYS: PolicyKey[] = ["innovationInvestment", "publicInfrastructure", "resourceManagement", "institutionalAdaptation", "redistribution", "educationInvestment", "informationAccessibility", "oversightInvestment"];
export const POLICY_LABELS: Record<PolicyKey, Bilingual> = {
  innovationInvestment: { zh: "创新投资", en: "Innovation investment" },
  publicInfrastructure: { zh: "公共基础设施与服务", en: "Public infrastructure & services" },
  resourceManagement: { zh: "资源管理", en: "Resource management" },
  institutionalAdaptation: { zh: "制度适应", en: "Institutional adaptation" },
  redistribution: { zh: "再分配转移", en: "Redistribution transfers" },
  educationInvestment: { zh: "教育与再培训", en: "Education & retraining" },
  informationAccessibility: { zh: "信息可及性", en: "Information accessibility" },
  oversightInvestment: { zh: "独立监督", en: "Independent oversight" },
};

/* ───────── Power ───────── */
export interface PowerVector {
  economicPower: number;
  institutionalPower: number;
  technologicalPower: number;
  narrativePower: number;
  agendaSettingPower: number;
}
export type PowerDim = keyof PowerVector;
export const POWER_DIMS: PowerDim[] = ["economicPower", "institutionalPower", "technologicalPower", "narrativePower", "agendaSettingPower"];
export const POWER_LABELS: Record<PowerDim, Bilingual> = {
  economicPower: { zh: "经济权力", en: "Economic power" },
  institutionalPower: { zh: "制度权力", en: "Institutional power" },
  technologicalPower: { zh: "技术权力", en: "Technological power" },
  narrativePower: { zh: "叙事权力", en: "Narrative power" },
  agendaSettingPower: { zh: "议程设置权", en: "Agenda-setting power" },
};

export interface Stakeholder {
  id: string;
  name: string;
  nameEn?: string;
  populationShare: number; // ≥ 0, normalized across stakeholders before use
  resources: number; // ≥ 0, abstract resource stock
  power: PowerVector; // ≥ 0 raw scores, normalized per dimension across stakeholders
  preferences: Record<PolicyKey, number>; // ≥ 0 raw scores, normalized to sum 1 before use
  informationAccess: number; // [0, 1]
  participationCapacity: number; // [0, 1]
  expertise: number; // [0, 1] — used only by the hybrid mechanism
}

/* ───────── Governance ───────── */
export type Mechanism = "equal" | "population" | "resource" | "influence" | "hybrid";
export const MECHANISMS: Mechanism[] = ["equal", "population", "resource", "influence", "hybrid"];
export const MECHANISM_LABELS: Record<Mechanism, Bilingual> = {
  equal: { zh: "群体等权", en: "Equal stakeholder weight" },
  population: { zh: "人口比例", en: "Population-proportional" },
  resource: { zh: "资源比例", en: "Resource-proportional" },
  influence: { zh: "影响力比例", en: "Influence-proportional" },
  hybrid: { zh: "混合治理", en: "Hybrid governance" },
};

export interface HybridWeights { population: number; expertise: number; authority: number; resources: number; participation: number }

export interface GovernanceConfig {
  mechanism: Mechanism;
  /** "allocation": weighted average of preferences; "bargaining": asymmetric Nash bargaining with the mechanism's weights as bargaining power. */
  procedure: "allocation" | "bargaining";
  hybrid: HybridWeights;
  constraintsEnabled: boolean;
  minShare: Record<PolicyKey, number>;
  maxShare: Record<PolicyKey, number>;
  agendaEnabled: boolean; // agenda filtering before the decision stage
  agendaCapacity: number; // number of policy categories that reach the decision stage (1–8)
}

export interface FeedbackSwitches {
  resourceToPower: boolean; // resources → economic power
  technologyToPower: boolean; // AI ownership → technological power
  narrativeToAgenda: boolean; // narrative power → agenda-setting power
  competition: boolean; // pull of all power dimensions toward equal shares
  transparency: boolean; // information spending pulls narrative power toward population shares
  participation: boolean; // participation capacity pulls institutional power toward population shares
  oversight: boolean; // oversight spending limits institutional-power concentration
  coordinationBenefit: boolean; // concentrated power lowers coordination cost (trade-off)
}

/* ───────── AI ───────── */
export interface AITechnology {
  capability: number;
  adoptionRate: number;
  automationPotential: number;
  accessCost: number;
  ownershipConcentration: number;
  knowledgeAccessibility: number;
  humanComplementarity: number;
  energyRequirement: number;
}
export const AI_KEYS: (keyof AITechnology)[] = ["capability", "adoptionRate", "automationPotential", "accessCost", "ownershipConcentration", "knowledgeAccessibility", "humanComplementarity", "energyRequirement"];
export const AI_LABELS: Record<keyof AITechnology, Bilingual> = {
  capability: { zh: "能力上限", en: "Capability" },
  adoptionRate: { zh: "采用速度", en: "Adoption rate" },
  automationPotential: { zh: "自动化潜力", en: "Automation potential" },
  accessCost: { zh: "获取成本", en: "Access cost" },
  ownershipConcentration: { zh: "所有权集中度", en: "Ownership concentration" },
  knowledgeAccessibility: { zh: "知识可及性", en: "Knowledge accessibility" },
  humanComplementarity: { zh: "人机互补", en: "Human complementarity" },
  energyRequirement: { zh: "能源需求", en: "Energy requirement" },
};

export interface AIEconomyState {
  laborDemand: number;
  laborIncome: number;
  capitalIncome: number;
  totalOutput: number;
  transitionCosts: number;
  publicRevenue: number;
  householdResources: number;
  retrainingCapacity: number;
  workingTime: number;
}

export interface DistributionConfig {
  taxRate: number; // share of output collected as public budget, [0, 0.5]
  aiDividend: number; // share of AI-attributable capital income paid out by population share, [0, 1]
  transferMode: "universal" | "targeted";
  workingTimeReduction: number; // [0, 0.3]
}

export type NetworkType = "star" | "distributed" | "modular" | "random" | "corePeriphery";

/**
 * Optional tick-by-tick coupling of a synthetic information network into the integrated model.
 * Each tick a message from a central and a peripheral source diffuses over a fixed synthetic
 * population network; its coverage replaces mean stakeholder information access in knowledge access.
 */
export interface InformationCoupling {
  enabled: boolean;
  networkType: NetworkType;
  nodes: number; // 10–80
  connectivity: number; // [0,1]
  rounds: number; // 1–15
  verificationCost: number; // [0,1]
  attention: number; // [0,1]
}

/** Pre-generated exogenous randomness (raw draws, independent of any configuration). */
export interface Exogenous {
  t: number;
  climateZ: number; // standard normal
  shockU: number; // uniform — shock occurs if shockU < p(env)
  shockSize: number; // uniform — scales shock size
}

/* ───────── Historical data ───────── */
export interface HistoricalObservation {
  entityId: string;
  entityName: string;
  year: number;
  variable: string;
  value: number | null;
  unit: string;
  sourceId: string;
  lowerBound?: number;
  upperBound?: number;
  notes?: string;
}

export interface InformationNode {
  id: string;
  informationAccess: number;
  audienceReach: number;
  sourceCredibility: number;
  attentionCapacity: number;
  exposureDiversity: number;
}
