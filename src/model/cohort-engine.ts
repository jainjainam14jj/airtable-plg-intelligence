import type { ModelAssumptions, CohortData, CohortMonthSnapshot, CohortInput, Tier } from './types';

export function generateCohort(input: CohortInput, assumptions: ModelAssumptions, numMonths: number = 24): CohortData {
  const { tier } = input;
  const { monthlyLogoChurn, monthlySeatExpansion, pricePerSeat, aiCreditAdoptionRate, aiRevenuePerActiveUser, annualUpgrade } = assumptions;
  const churnRate = monthlyLogoChurn[tier];
  const expansionRate = monthlySeatExpansion[tier];
  const price = pricePerSeat[tier];
  const monthlyUpgradeTeamToBiz = 1 - Math.pow(1 - annualUpgrade.teamToBusiness, 1 / 12);
  const monthlyUpgradeBizToEnt = 1 - Math.pow(1 - annualUpgrade.businessToEnterprise, 1 / 12);
  const months: CohortMonthSnapshot[] = [];
  let prevCustomers = input.startingCustomers;
  let prevSeats = input.avgSeats;
  const m0BaseMRR = prevCustomers * prevSeats * price;
  const m0AIMRR = prevCustomers * aiCreditAdoptionRate * aiRevenuePerActiveUser;
  months.push({ monthNumber: 0, customersRetained: prevCustomers, seatsPerCustomer: prevSeats, baseMRR: m0BaseMRR, aiMRR: m0AIMRR, totalMRR: m0BaseMRR + m0AIMRR, expansionMRR: 0, contractionMRR: 0, churnedMRR: 0 });
  for (let m = 1; m <= numMonths; m++) {
    let effectiveChurnRate = churnRate;
    if (tier === 'team') effectiveChurnRate += monthlyUpgradeTeamToBiz;
    if (tier === 'business') effectiveChurnRate += monthlyUpgradeBizToEnt;
    const currentCustomers = Math.max(0, Math.round(prevCustomers * (1 - effectiveChurnRate)));
    const currentSeats = prevSeats * (1 + expansionRate);
    const currentBaseMRR = currentCustomers * currentSeats * price;
    const currentAIMRR = currentCustomers * aiCreditAdoptionRate * aiRevenuePerActiveUser;
    const churnedCustomers = prevCustomers - currentCustomers;
    const churnedMRR = Math.max(0, churnedCustomers * prevSeats * price);
    const retainedBaseMRRPrior = currentCustomers * prevSeats * price;
    const retainedBaseMRRCurrent = currentCustomers * currentSeats * price;
    const rawDelta = retainedBaseMRRCurrent - retainedBaseMRRPrior;
    const expansionMRR = Math.max(0, rawDelta);
    const contractionMRR = Math.abs(Math.min(0, rawDelta));
    months.push({ monthNumber: m, customersRetained: currentCustomers, seatsPerCustomer: parseFloat(currentSeats.toFixed(2)), baseMRR: parseFloat(currentBaseMRR.toFixed(2)), aiMRR: parseFloat(currentAIMRR.toFixed(2)), totalMRR: parseFloat((currentBaseMRR + currentAIMRR).toFixed(2)), expansionMRR: parseFloat(expansionMRR.toFixed(2)), contractionMRR: parseFloat(contractionMRR.toFixed(2)), churnedMRR: parseFloat(churnedMRR.toFixed(2)) });
    prevCustomers = currentCustomers;
    prevSeats = currentSeats;
  }
  return { cohortId: `${input.signupMonth.toISOString().slice(0, 7)}-${tier}`, signupMonth: input.signupMonth, tier, startingCustomers: input.startingCustomers, months };
}

export function calculateNRR(cohortData: CohortData): number {
  const { months } = cohortData;
  const lastIdx = Math.min(12, months.length - 1);
  return months[0].totalMRR > 0 ? months[lastIdx].totalMRR / months[0].totalMRR : 1.0;
}

export function calculateGRR(cohortData: CohortData): number {
  const { months } = cohortData;
  const lastIdx = Math.min(12, months.length - 1);
  const m0 = months[0];
  const mN = months[lastIdx];
  const pricePerSeat = m0.customersRetained > 0 && m0.seatsPerCustomer > 0 ? m0.baseMRR / (m0.customersRetained * m0.seatsPerCustomer) : 0;
  const retainedAtOriginalSeats = mN.customersRetained * m0.seatsPerCustomer * pricePerSeat;
  return m0.baseMRR > 0 ? Math.min(1.0, retainedAtOriginalSeats / m0.baseMRR) : 1.0;
}

export function calculateBlendedNRR(cohorts: CohortData[]): number {
  let weightedSum = 0;
  let totalWeight = 0;
  for (const cohort of cohorts) {
    const startMRR = cohort.months[0]?.totalMRR ?? 0;
    const nrr = calculateNRR(cohort);
    weightedSum += nrr * startMRR;
    totalWeight += startMRR;
  }
  return totalWeight > 0 ? weightedSum / totalWeight : 1.0;
}

export function calculateBlendedGRR(cohorts: CohortData[]): number {
  let weightedSum = 0;
  let totalWeight = 0;
  for (const cohort of cohorts) {
    const startMRR = cohort.months[0]?.totalMRR ?? 0;
    const grr = calculateGRR(cohort);
    weightedSum += grr * startMRR;
    totalWeight += startMRR;
  }
  return totalWeight > 0 ? weightedSum / totalWeight : 1.0;
}
