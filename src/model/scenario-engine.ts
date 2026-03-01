import type { ModelAssumptions, MonthlyMetrics, ScenarioConfig, ScenarioProjection, ScenarioName, Tier } from './types';
import { calculateNewMRR } from './plg-funnel';
import { generateCohort, calculateBlendedNRR, calculateBlendedGRR } from './cohort-engine';

export const DEFAULT_ASSUMPTIONS: ModelAssumptions = {
  monthlyFreeSignups: 15_000,
  freeToPaidConversionRate: 0.04,
  tierDist: { team: 0.70, business: 0.25, enterprise: 0.05 },
  avgStartingSeats: { team: 5, business: 12, enterprise: 50 },
  monthlySeatExpansion: { team: 0.03, business: 0.05, enterprise: 0.08 },
  annualUpgrade: { teamToBusiness: 0.10, businessToEnterprise: 0.05 },
  monthlyLogoChurn: { team: 0.03, business: 0.015, enterprise: 0.005 },
  pricePerSeat: { team: 20, business: 45, enterprise: 85 },
  aiCreditAdoptionRate: 0.30,
  aiRevenuePerActiveUser: 3.00,
  aiInferenceCostPerCredit: 0.002,
  baseGrossMargin: 0.92,
  aiGrossMargin: 0.65,
};

export const SCENARIO_CONFIGS: Record<ScenarioName, ScenarioConfig> = {
  bear: { name: 'bear', description: 'AI Cannibalizes Margins, Growth Slows', assumptionsOverrides: { freeToPaidConversionRate: 0.03, monthlySeatExpansion: { team: 0.02, business: 0.03, enterprise: 0.05 }, aiCreditAdoptionRate: 0.50, aiRevenuePerActiveUser: 1.50, aiInferenceCostPerCredit: 0.0026, baseGrossMargin: 0.78, aiGrossMargin: 0.45, monthlyLogoChurn: { team: 0.04, business: 0.02, enterprise: 0.008 } } },
  base: { name: 'base', description: 'Steady State, AI Adds Incremental Value', assumptionsOverrides: { baseGrossMargin: 0.85, aiGrossMargin: 0.65 } },
  bull: { name: 'bull', description: 'AI Becomes Primary Expansion Lever', assumptionsOverrides: { freeToPaidConversionRate: 0.055, monthlySeatExpansion: { team: 0.04, business: 0.07, enterprise: 0.10 }, aiCreditAdoptionRate: 0.60, aiRevenuePerActiveUser: 5.00, aiInferenceCostPerCredit: 0.0018, baseGrossMargin: 0.88, aiGrossMargin: 0.72, monthlyLogoChurn: { team: 0.025, business: 0.012, enterprise: 0.003 } } },
};

function mergeAssumptions(base: ModelAssumptions, overrides: Partial<ModelAssumptions>): ModelAssumptions {
  return {
    ...base, ...overrides,
    tierDist: { ...base.tierDist, ...(overrides.tierDist ?? {}) },
    avgStartingSeats: { ...base.avgStartingSeats, ...(overrides.avgStartingSeats ?? {}) },
    monthlySeatExpansion: { ...base.monthlySeatExpansion, ...(overrides.monthlySeatExpansion ?? {}) },
    annualUpgrade: { ...base.annualUpgrade, ...(overrides.annualUpgrade ?? {}) },
    monthlyLogoChurn: { ...base.monthlyLogoChurn, ...(overrides.monthlyLogoChurn ?? {}) },
    pricePerSeat: { ...base.pricePerSeat, ...(overrides.pricePerSeat ?? {}) },
  };
}

export function projectScenario(baseAssumptions: ModelAssumptions, overrides: Partial<ModelAssumptions>, numMonths: number = 12, startingMRR: number = 39_833_333): MonthlyMetrics[] {
  const assumptions = mergeAssumptions(baseAssumptions, overrides);
  const tiers: Tier[] = ['team', 'business', 'enterprise'];
  const activeCohorts: ReturnType<typeof generateCohort>[] = [];
  const results: MonthlyMetrics[] = [];
  const startDate = new Date('2025-01-01');
  let openingMRR = startingMRR;
  let totalPaidCustomers = 166_000;
  for (let m = 1; m <= numMonths; m++) {
    const monthDate = new Date(startDate);
    monthDate.setMonth(startDate.getMonth() + m - 1);
    const newPaidOrgs = Math.round(assumptions.monthlyFreeSignups * assumptions.freeToPaidConversionRate);
    for (const tier of tiers) {
      const tierOrgs = Math.round(newPaidOrgs * assumptions.tierDist[tier]);
      activeCohorts.push(generateCohort({ signupMonth: new Date(monthDate), tier, startingCustomers: tierOrgs, startingMRR: tierOrgs * assumptions.avgStartingSeats[tier] * assumptions.pricePerSeat[tier], avgSeats: assumptions.avgStartingSeats[tier] }, assumptions, numMonths - m + 1));
    }
    let totalExpansionMRR = 0, totalContractionMRR = 0, totalChurnedMRR = 0;
    let totalBaseMRR = 0, totalAIMRR = 0, totalCustomers = 0;
    let newCustomersThisMonth = 0, churnedCustomersThisMonth = 0;
    for (const cohort of activeCohorts) {
      const cohortAge = Math.round((monthDate.getTime() - cohort.signupMonth.getTime()) / (1000 * 60 * 60 * 24 * 30.44));
      const snap = cohort.months.find((s) => s.monthNumber === cohortAge);
      if (!snap) continue;
      const prevSnap = cohort.months.find((s) => s.monthNumber === cohortAge - 1);
      totalBaseMRR += snap.baseMRR;
      totalAIMRR += snap.aiMRR;
      totalCustomers += snap.customersRetained;
      totalExpansionMRR += snap.expansionMRR;
      totalContractionMRR += snap.contractionMRR;
      totalChurnedMRR += snap.churnedMRR;
      if (cohortAge === 0) newCustomersThisMonth += snap.customersRetained;
      if (prevSnap) churnedCustomersThisMonth += Math.max(0, prevSnap.customersRetained - snap.customersRetained);
    }
    const newMRR = calculateNewMRR(assumptions);
    const closingMRR = totalBaseMRR + totalAIMRR;
    const blendedMargin = calculateBlendedMargin(totalBaseMRR, totalAIMRR, assumptions.baseGrossMargin, assumptions.aiGrossMargin);
    results.push({ month: new Date(monthDate), openingMRR, newMRR, expansionMRR: totalExpansionMRR, contractionMRR: totalContractionMRR, churnedMRR: totalChurnedMRR, closingMRR, netNewMRR: closingMRR - openingMRR, mrr: closingMRR, arr: closingMRR * 12, baseMRR: totalBaseMRR, aiMRR: totalAIMRR, totalPaidCustomers: totalCustomers, newPaidCustomers: newCustomersThisMonth, churnedCustomers: churnedCustomersThisMonth, blendedGrossMargin: parseFloat(blendedMargin.toFixed(4)), grossProfit: parseFloat((closingMRR * blendedMargin).toFixed(2)), nrr: calculateBlendedNRR(activeCohorts.filter((c) => c.months.length >= 13)), grr: calculateBlendedGRR(activeCohorts.filter((c) => c.months.length >= 13)) });
    openingMRR = closingMRR;
    totalPaidCustomers = totalCustomers;
  }
  return results;
}

export function calculateBlendedMargin(nonAiRev: number, aiRev: number, baseMargin: number, aiMargin: number): number {
  const total = nonAiRev + aiRev;
  if (total === 0) return baseMargin;
  return (nonAiRev * baseMargin + aiRev * aiMargin) / total;
}

export function calculateImpliedValuation(endingARR: number, multiple: number): number {
  return endingARR * multiple;
}

export function runScenario(scenarioName: ScenarioName, baseAssumptions: ModelAssumptions = DEFAULT_ASSUMPTIONS, numMonths: number = 12, startingMRR: number = 39_833_333): ScenarioProjection {
  const config = SCENARIO_CONFIGS[scenarioName];
  const months = projectScenario(baseAssumptions, config.assumptionsOverrides, numMonths, startingMRR);
  const startingARR = startingMRR * 12;
  const endingARR = months[months.length - 1].arr;
  const avgBlendedMargin = months.reduce((s, m) => s + m.blendedGrossMargin, 0) / months.length;
  const impliedFCFMargin = avgBlendedMargin - 0.55;
  return { scenario: scenarioName, months, summary: { startingARR, endingARR, arrGrowthPct: parseFloat(((endingARR - startingARR) / startingARR * 100).toFixed(2)), avgBlendedMargin: parseFloat((avgBlendedMargin * 100).toFixed(2)), impliedFCFMargin: parseFloat((impliedFCFMargin * 100).toFixed(2)), valuationAt15x: calculateImpliedValuation(endingARR, 15), valuationAt20x: calculateImpliedValuation(endingARR, 20), valuationAt25x: calculateImpliedValuation(endingARR, 25) } };
}
