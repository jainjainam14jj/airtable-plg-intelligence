import type { ModelAssumptions, WaterfallStep, PLGFunnelStage, Tier } from './types';

export function calculateNewMRR(assumptions: ModelAssumptions): number {
  const { monthlyFreeSignups, freeToPaidConversionRate, tierDist, pricePerSeat, avgStartingSeats } = assumptions;
  const tiers: Tier[] = ['team', 'business', 'enterprise'];
  const blendedMRRPerConvert = tiers.reduce((sum, tier) => {
    return sum + tierDist[tier] * pricePerSeat[tier] * avgStartingSeats[tier];
  }, 0);
  const newPaidOrgs = monthlyFreeSignups * freeToPaidConversionRate;
  return newPaidOrgs * blendedMRRPerConvert;
}

export function calculateNewMRRByTier(assumptions: ModelAssumptions): Record<Tier, number> {
  const { monthlyFreeSignups, freeToPaidConversionRate, tierDist, pricePerSeat, avgStartingSeats } = assumptions;
  const newPaidOrgs = monthlyFreeSignups * freeToPaidConversionRate;
  const tiers: Tier[] = ['team', 'business', 'enterprise'];
  return tiers.reduce((acc, tier) => {
    acc[tier] = newPaidOrgs * tierDist[tier] * pricePerSeat[tier] * avgStartingSeats[tier];
    return acc;
  }, {} as Record<Tier, number>);
}

export function calculateConversionWaterfall(assumptions: ModelAssumptions): WaterfallStep[] {
  const { monthlyFreeSignups, freeToPaidConversionRate, tierDist, pricePerSeat, avgStartingSeats } = assumptions;
  const ACTIVATION_RATE = 0.55;
  const HABIT_FORMATION_RATE = 0.45;
  const FEATURE_GATE_RATE = 0.60;
  const activated = monthlyFreeSignups * ACTIVATION_RATE;
  const habitFormed = activated * HABIT_FORMATION_RATE;
  const gateReached = habitFormed * FEATURE_GATE_RATE;
  const converted = monthlyFreeSignups * freeToPaidConversionRate;
  const tiers: Tier[] = ['team', 'business', 'enterprise'];
  const newMRR = calculateNewMRR(assumptions);
  const mrrByTier = calculateNewMRRByTier(assumptions);
  const steps: WaterfallStep[] = [
    { label: 'Monthly Free Signups', value: monthlyFreeSignups, runningTotal: monthlyFreeSignups, isSubtotal: false, category: 'start' },
    { label: `Activated (${(ACTIVATION_RATE * 100).toFixed(0)}% of signups)`, value: -(monthlyFreeSignups - activated), runningTotal: activated, isSubtotal: false, category: 'outflow' },
    { label: `Habit-Formed WAUs (${(HABIT_FORMATION_RATE * 100).toFixed(0)}% of activated)`, value: -(activated - habitFormed), runningTotal: habitFormed, isSubtotal: false, category: 'outflow' },
    { label: `Reached Feature Gate (${(FEATURE_GATE_RATE * 100).toFixed(0)}% of habit-formed)`, value: -(habitFormed - gateReached), runningTotal: gateReached, isSubtotal: false, category: 'outflow' },
    { label: `Converted to Paid (${(freeToPaidConversionRate * 100).toFixed(1)}% blended)`, value: converted, runningTotal: converted, isSubtotal: true, category: 'end' },
  ];
  let runningMRR = 0;
  for (const tier of tiers) {
    runningMRR += mrrByTier[tier];
    steps.push({ label: `New MRR - ${tier.charAt(0).toUpperCase() + tier.slice(1)} tier`, value: mrrByTier[tier], runningTotal: runningMRR, isSubtotal: false, category: 'inflow' });
  }
  steps.push({ label: 'Total New MRR', value: 0, runningTotal: newMRR, isSubtotal: true, category: 'end' });
  return steps;
}

export function buildFunnelStages(assumptions: ModelAssumptions): PLGFunnelStage[] {
  const { monthlyFreeSignups, freeToPaidConversionRate } = assumptions;
  const ACTIVATION_RATE = 0.55;
  const HABIT_FORMATION_RATE = 0.45;
  const FEATURE_GATE_RATE = 0.60;
  const activated = monthlyFreeSignups * ACTIVATION_RATE;
  const habitFormed = activated * HABIT_FORMATION_RATE;
  const gateReached = habitFormed * FEATURE_GATE_RATE;
  const converted = monthlyFreeSignups * freeToPaidConversionRate;
  const newMRR = calculateNewMRR(assumptions);
  return [
    { stageName: 'Free Signups', count: monthlyFreeSignups, conversionRateFromPrior: 1.0, mrrImpact: 0 },
    { stageName: 'Activated', count: Math.round(activated), conversionRateFromPrior: ACTIVATION_RATE, mrrImpact: 0 },
    { stageName: 'Habit-Formed', count: Math.round(habitFormed), conversionRateFromPrior: HABIT_FORMATION_RATE, mrrImpact: 0 },
    { stageName: 'Feature Gate Hit', count: Math.round(gateReached), conversionRateFromPrior: FEATURE_GATE_RATE, mrrImpact: 0 },
    { stageName: 'Paid Convert', count: Math.round(converted), conversionRateFromPrior: freeToPaidConversionRate, mrrImpact: newMRR },
  ];
}
