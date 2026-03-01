import type { VarianceResult, VarianceStatus, RootCauseCategory, WaterfallStep, MonthlyMetrics } from './types';

const THRESHOLDS = { green: 5, yellow: 15 };

export function calculateVariance(planValue: number, actualValue: number, metricName: string, period: Date): VarianceResult {
  const absoluteVariance = actualValue - planValue;
  const percentageVariance = planValue !== 0 ? (absoluteVariance / Math.abs(planValue)) * 100 : 0;
  const absVariancePct = Math.abs(percentageVariance);
  const status: VarianceStatus = absVariancePct <= THRESHOLDS.green ? 'green' : absVariancePct <= THRESHOLDS.yellow ? 'yellow' : 'red';
  return { metricName, period, planValue, actualValue, absoluteVariance: parseFloat(absoluteVariance.toFixed(2)), percentageVariance: parseFloat(percentageVariance.toFixed(4)), status, rootCause: categorizeRootCause(metricName, percentageVariance) };
}

export function categorizeRootCause(metricName: string, variancePct: number): RootCauseCategory {
  const m = metricName.toLowerCase();
  if (m.includes('ai_mrr') || m.includes('ai_revenue') || m.includes('ai_adoption') || m.includes('ai_margin') || m.includes('credit')) return 'AI Monetization';
  if (m.includes('expansion_mrr') || m.includes('seat_expansion') || m.includes('nrr') || m.includes('upgrade')) return 'Expansion';
  if (m.includes('churn') || m.includes('contraction') || m.includes('grr') || m.includes('retention')) return 'Retention';
  if (m.includes('arpu') || m.includes('price') || m.includes('mix') || m.includes('blended') || m.includes('tier_dist')) return 'Price/Mix';
  return 'Volume';
}

export function generateWaterfallBridge(metrics: MonthlyMetrics): WaterfallStep[] {
  const { openingMRR, newMRR, expansionMRR, contractionMRR, churnedMRR, closingMRR } = metrics;
  let running = openingMRR;
  const fmt = (n: number) => parseFloat(n.toFixed(2));
  return [
    { label: 'Starting MRR', value: openingMRR, runningTotal: fmt(running), isSubtotal: true, category: 'start' },
    { label: '+ New MRR', value: newMRR, runningTotal: fmt(running += newMRR), isSubtotal: false, category: 'inflow' },
    { label: '+ Expansion MRR', value: expansionMRR, runningTotal: fmt(running += expansionMRR), isSubtotal: false, category: 'inflow' },
    { label: '- Contraction MRR', value: -contractionMRR, runningTotal: fmt(running -= contractionMRR), isSubtotal: false, category: 'outflow' },
    { label: '- Churned MRR', value: -churnedMRR, runningTotal: fmt(running -= churnedMRR), isSubtotal: false, category: 'outflow' },
    { label: 'Ending MRR', value: 0, runningTotal: fmt(closingMRR), isSubtotal: true, category: 'end' },
  ];
}

export function generateVarianceWaterfallBridge(plan: MonthlyMetrics, actual: MonthlyMetrics): WaterfallStep[] {
  const startVar = actual.openingMRR - plan.openingMRR;
  const newVar = actual.newMRR - plan.newMRR;
  const expVar = actual.expansionMRR - plan.expansionMRR;
  const contrVar = -(actual.contractionMRR - plan.contractionMRR);
  const churnVar = -(actual.churnedMRR - plan.churnedMRR);
  const totalVar = actual.closingMRR - plan.closingMRR;
  let running = startVar;
  const fmt = (n: number) => parseFloat(n.toFixed(2));
  return [
    { label: 'Starting MRR Variance', value: startVar, runningTotal: fmt(running), isSubtotal: true, category: 'start' },
    { label: newVar >= 0 ? '+ New MRR Beat' : '- New MRR Miss', value: newVar, runningTotal: fmt(running += newVar), isSubtotal: false, category: newVar >= 0 ? 'inflow' : 'outflow' },
    { label: expVar >= 0 ? '+ Expansion Beat' : '- Expansion Miss', value: expVar, runningTotal: fmt(running += expVar), isSubtotal: false, category: expVar >= 0 ? 'inflow' : 'outflow' },
    { label: contrVar >= 0 ? '+ Less Contraction' : '- More Contraction', value: contrVar, runningTotal: fmt(running += contrVar), isSubtotal: false, category: contrVar >= 0 ? 'inflow' : 'outflow' },
    { label: churnVar >= 0 ? '+ Less Churn' : '- More Churn', value: churnVar, runningTotal: fmt(running += churnVar), isSubtotal: false, category: churnVar >= 0 ? 'inflow' : 'outflow' },
    { label: 'Ending MRR Variance', value: 0, runningTotal: fmt(totalVar), isSubtotal: true, category: 'end' },
  ];
}

export function batchVarianceAnalysis(plan: MonthlyMetrics, actual: MonthlyMetrics): VarianceResult[] {
  const period = actual.month;
  const pairs: Array<[string, number, number]> = [
    ['total_mrr', plan.mrr, actual.mrr],
    ['arr', plan.arr, actual.arr],
    ['new_mrr', plan.newMRR, actual.newMRR],
    ['expansion_mrr', plan.expansionMRR, actual.expansionMRR],
    ['contraction_mrr', plan.contractionMRR, actual.contractionMRR],
    ['churned_mrr', plan.churnedMRR, actual.churnedMRR],
    ['ai_mrr', plan.aiMRR, actual.aiMRR],
    ['base_mrr', plan.baseMRR, actual.baseMRR],
    ['blended_gross_margin', plan.blendedGrossMargin, actual.blendedGrossMargin],
    ['nrr', plan.nrr, actual.nrr],
    ['grr', plan.grr, actual.grr],
    ['total_paid_customers', plan.totalPaidCustomers, actual.totalPaidCustomers],
  ];
  return pairs.map(([name, p, a]) => calculateVariance(p, a, name, period));
}
