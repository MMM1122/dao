/**
 * AI economy submodel — ILLUSTRATIVE mechanisms, not a labour-market forecast.
 *
 * Adoption (resource- and budget-constrained):
 *   unitCost   c = 0.05 + 0.45·accessCost
 *   Δα         = min( adoptionRate·max(0, capability − α), funding / c )
 *   α_t        = min(α + Δα, capability);  adoptionCost = Δα·c  (≤ funding)
 *   energy     E = 0.02·energyRequirement·α_t;  E_used = min(E, 0.5·availableResources)
 *   α_eff      = α_t · E_used / E   (energy shortfall scales effective adoption down)
 * Tasks & employment (automation ≠ permanent unemployment):
 *   automated a = automationPotential·α_eff
 *   new tasks  n' = n + 0.03·α_eff·humanComplementarity·(0.4 + 0.6·knowledge)·(1 − n) − 0.01·n
 *   retraining ρ = 0.1 + 0.8·educationIntensity
 *   laborDemand M* = clip(1 − a + 0.6·n + 0.5·workingTimeReduction·a)
 *   employment M' = M + 0.6·(M* − M)            if M* < M  (displacement is fast)
 *                 = M + (0.05 + 0.3ρ)·(M* − M)  otherwise  (re-matching is slow, faster with retraining)
 *   transitionCosts = max(0, M* − M')           (unmatched workers; zero when matched)
 * Productivity & distribution:
 *   boost b = 0.8·α_eff·(0.5·automationPotential + 0.5·humanComplementarity)
 *   laborShare λ = clip(0.6·(1 − 0.7·a) + 0.25·humanComplementarity·α_eff, 0.05, 0.9)
 *   AI-attributable fraction of capital income φ = b / (1 + b)
 */
import type { AITechnology } from "./types";

export interface AIStepInput {
  prevAdoption: number;
  prevNewTasks: number;
  prevEmployment: number;
  tech: AITechnology;
  funding: number;
  availableResources: number;
  educationIntensity: number;
  knowledge: number;
  workingTimeReduction: number;
}

export interface AIStepResult {
  adoption: number;
  effectiveAdoption: number;
  adoptionCost: number;
  unspentFunding: number;
  energyDemand: number;
  energyUsed: number;
  automatedShare: number;
  newTasks: number;
  retrainingCapacity: number;
  laborDemand: number;
  employment: number;
  transitionCosts: number;
  productivityBoost: number;
  laborShare: number;
  aiCapitalFraction: number;
}

const c01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

export function aiStep(i: AIStepInput): AIStepResult {
  const T = i.tech;
  const unitCost = 0.05 + 0.45 * T.accessCost;
  const desired = T.adoptionRate * Math.max(0, T.capability - i.prevAdoption);
  const affordable = Math.max(0, i.funding) / unitCost;
  const delta = Math.min(desired, affordable);
  const adoption = Math.min(i.prevAdoption + delta, T.capability);
  const adoptionCost = delta * unitCost;
  const energyDemand = 0.02 * T.energyRequirement * adoption;
  const energyUsed = Math.min(energyDemand, 0.5 * Math.max(0, i.availableResources));
  const effectiveAdoption = energyDemand > 0 ? (adoption * energyUsed) / energyDemand : adoption;
  const automatedShare = T.automationPotential * effectiveAdoption;
  const newTasks = c01(i.prevNewTasks + 0.03 * effectiveAdoption * T.humanComplementarity * (0.4 + 0.6 * i.knowledge) * (1 - i.prevNewTasks) - 0.01 * i.prevNewTasks);
  const retrainingCapacity = 0.1 + 0.8 * c01(i.educationIntensity);
  const laborDemand = c01(1 - automatedShare + 0.6 * newTasks + 0.5 * i.workingTimeReduction * automatedShare);
  const speed = laborDemand < i.prevEmployment ? 0.6 : 0.05 + 0.3 * retrainingCapacity;
  const employment = c01(i.prevEmployment + speed * (laborDemand - i.prevEmployment));
  const productivityBoost = 0.8 * effectiveAdoption * (0.5 * T.automationPotential + 0.5 * T.humanComplementarity);
  const laborShare = Math.min(0.9, Math.max(0.05, 0.6 * (1 - 0.7 * automatedShare) + 0.25 * T.humanComplementarity * effectiveAdoption));
  return {
    adoption, effectiveAdoption, adoptionCost, unspentFunding: Math.max(0, i.funding) - adoptionCost, energyDemand, energyUsed,
    automatedShare, newTasks, retrainingCapacity, laborDemand, employment, transitionCosts: Math.max(0, laborDemand - employment),
    productivityBoost, laborShare, aiCapitalFraction: productivityBoost / (1 + productivityBoost),
  };
}

export const NO_AI: AITechnology = { capability: 0, adoptionRate: 0, automationPotential: 0, accessCost: 0.5, ownershipConcentration: 0.5, knowledgeAccessibility: 0.5, humanComplementarity: 0.5, energyRequirement: 0.5 };
export const DEFAULT_AI: AITechnology = { capability: 0.6, adoptionRate: 0.1, automationPotential: 0.5, accessCost: 0.5, ownershipConcentration: 0.6, knowledgeAccessibility: 0.5, humanComplementarity: 0.5, energyRequirement: 0.5 };

/** Scenario presets: transparent parameter changes, not ideological labels. */
export const AI_PRESETS: { id: string; zh: string; en: string; note: { zh: string; en: string }; ai: Partial<AITechnology>; dist?: { aiDividend?: number; workingTimeReduction?: number } }[] = [
  { id: "concentrated", zh: "AI 所有权集中", en: "Concentrated AI Ownership", note: { zh: "所有权集中度 0.95，无红利分享。", en: "Ownership concentration 0.95, no dividend." }, ai: { ownershipConcentration: 0.95, accessCost: 0.7 }, dist: { aiDividend: 0 } },
  { id: "broad", zh: "AI 广泛可及", en: "Broad AI Accessibility", note: { zh: "低获取成本、低所有权集中、高知识可及。", en: "Low access cost, low ownership concentration, high knowledge accessibility." }, ai: { ownershipConcentration: 0.2, accessCost: 0.2, knowledgeAccessibility: 0.85 } },
  { id: "slow-adapt", zh: "高自动化 · 适应缓慢", en: "High Automation, Slow Adaptation", note: { zh: "高自动化潜力、低互补；教育投入取决于治理。", en: "High automation potential, low complementarity; education spending depends on governance." }, ai: { automationPotential: 0.9, humanComplementarity: 0.15, adoptionRate: 0.25 } },
  { id: "complement", zh: "人机互补", en: "Human–AI Complementarity", note: { zh: "低自动化、高互补。", en: "Lower automation potential, high complementarity." }, ai: { automationPotential: 0.3, humanComplementarity: 0.85 } },
  { id: "public-infra", zh: "公共资助 AI 基础设施", en: "Publicly Funded AI Infrastructure", note: { zh: "低获取成本、低集中、部分红利分享（资金来自公共预算的创新类目）。", en: "Low access cost and concentration, partial dividend (funded via the innovation budget line)." }, ai: { accessCost: 0.15, ownershipConcentration: 0.3 }, dist: { aiDividend: 0.4 } },
  { id: "competitive", zh: "竞争性技术生态", en: "Competitive Technology Ecosystem", note: { zh: "中等成本、低集中、较快采用。", en: "Moderate cost, low concentration, faster adoption." }, ai: { ownershipConcentration: 0.35, adoptionRate: 0.2, accessCost: 0.4 } },
  { id: "low-adopt", zh: "低采用 · 高转型成本", en: "Low Adoption, High Transition Costs", note: { zh: "高获取成本、低采用速度、高能源需求。", en: "High access cost, slow adoption, high energy requirement." }, ai: { accessCost: 0.9, adoptionRate: 0.03, energyRequirement: 0.9 } },
];
