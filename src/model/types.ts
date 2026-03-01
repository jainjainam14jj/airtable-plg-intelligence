// ============================================================
// types.ts
// All TypeScript interfaces for the PLG Revenue Intelligence Model
// ============================================================

// --------------- Core Assumption Types ----------------------

export type AssumptionCategory = 'conversion' | 'expansion' | 'churn' | 'pricing' | 'ai';
export type Tier = 'team' | 'business' | 'enterprise';
export type ScenarioName = 'bear' | 'base' | 'bull';
export type VarianceStatus = 'green' | 'yellow' | 'red';
export type RootCauseCategory =
  | 'Volume'
  | 'Price/Mix'
  | 'Expansion'
  | 'Retention'
  | 'AI Monetization';

// --------------- Model Assumptions --------------------------

export interface ModelAssumptions {
  // Conversion
  monthlyFreeSignups: number;
  freeToPaidConversionRate: number;
  tierDist: Record<Tier, number>;
  // Expansion
  avgStartingSeats: Record<Tier, number>;
  monthlySeatExpansion: Record<Tier, number>;
  annualUpgrade: {
    teamToBusiness: number;
    businessToEnterprise: number;
  };
  // Churn
  monthlyLogoChurn: Record<Tier, number>;
  // Pricing
  pricePerSeat: Record<Tier, number>;
  // AI
  aiCreditAdoptionRate: number;
  aiRevenuePerActiveUser: number;
  aiInferenceCostPerCredit: number;
  baseGrossMargin: number;
  aiGrossMargin: number;
}

// --------------- Cohort Types --------------------------------

export interface CohortInput {
  signupMonth: Date;
  tier: Tier;
  startingCustomers: number;
  startingMRR: number;
  avgSeats: number;
}

export interface CohortMonthSnapshot {
  monthNumber: number;
  customersRetained: number;
  seatsPerCustomer: number;
  baseMRR: number;
  aiMRR: number;
  totalMRR: number;
  expansionMRR: number;
  contractionMRR: number;
  churnedMRR: number;
}

export interface CohortData {
  cohortId: string;
  signupMonth: Date;
  tier: Tier;
  startingCustomers: number;
  months: CohortMonthSnapshot[];
}

// --------------- Monthly Business Metrics -------------------

export interface MonthlyMetrics {
  month: Date;
  openingMRR: number;
  newMRR: number;
  expansionMRR: number;
  contractionMRR: number;
  churnedMRR: number;
  closingMRR: number;
  netNewMRR: number;
  mrr: number;
  arr: number;
  baseMRR: number;
  aiMRR: number;
  totalPaidCustomers: number;
  newPaidCustomers: number;
  churnedCustomers: number;
  blendedGrossMargin: number;
  grossProfit: number;
  nrr: number;
  grr: number;
}

// --------------- Scenario Types ------------------------------

export interface ScenarioConfig {
  name: ScenarioName;
  description: string;
  assumptionsOverrides: Partial<ModelAssumptions>;
}

export interface ScenarioProjection {
  scenario: ScenarioName;
  months: MonthlyMetrics[];
  summary: {
    startingARR: number;
    endingARR: number;
    arrGrowthPct: number;
    avgBlendedMargin: number;
    impliedFCFMargin: number;
    valuationAt15x: number;
    valuationAt20x: number;
    valuationAt25x: number;
  };
}

// --------------- Variance Types ------------------------------

export interface VarianceResult {
  metricName: string;
  period: Date;
  planValue: number;
  actualValue: number;
  absoluteVariance: number;
  percentageVariance: number;
  status: VarianceStatus;
  rootCause: RootCauseCategory;
  aiExplanation?: string;
}

// --------------- Waterfall Bridge ----------------------------

export interface WaterfallStep {
  label: string;
  value: number;
  runningTotal: number;
  isSubtotal: boolean;
  category: 'start' | 'inflow' | 'outflow' | 'end';
}

// --------------- PLG Funnel Types ----------------------------

export interface PLGFunnelStage {
  stageName: string;
  count: number;
  conversionRateFromPrior: number;
  mrrImpact: number;
}
