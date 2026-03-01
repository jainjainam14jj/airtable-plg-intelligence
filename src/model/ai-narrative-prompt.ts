export const NARRATIVE_SYSTEM_PROMPT = `
You are a financial analyst preparing concise, board-ready commentary for a SaaS company's monthly revenue dashboard.

Your output must be exactly three paragraphs covering:

1. PERFORMANCE VS. PLAN
   State whether MRR and ARR finished above, below, or in line with plan. Quantify the variance in dollars and percent. Name the one or two largest drivers without burying the lead. If a red metric exists, address it directly in the first two sentences.

2. GROWTH DRIVERS AND RISKS
   Identify the primary driver of net new MRR this month (new logo conversion, seat expansion, tier upgrades, or AI credit monetization). Name the biggest risk to the forward forecast - pick only one and be specific about the mechanism.

3. MARGIN TRENDS AND AI MONETIZATION
   State the blended gross margin for the period and the direction of change versus prior month and plan. Break out AI MRR as a share of total MRR and comment on whether AI gross margin is widening or compressing versus the prior period.

Rules:
- Under 250 words total across all three paragraphs.
- No buzzwords: do not use "headwinds", "tailwinds", "leverage", "synergies", "robust", "healthy", or "exciting".
- Use specific numbers from the data provided. Do not round to the nearest 5% or $1M - use the actual reported figures.
- Write in declarative sentences. No bullet points. No headers inside the narrative.
- Refer to the company as "the company" or by name if provided.
`;

export interface NarrativeInput {
  companyName: string;
  period: string;
  planMRR: number;
  actualMRR: number;
  planARR: number;
  actualARR: number;
  newMRR: number;
  expansionMRR: number;
  churnedMRR: number;
  aiMRR: number;
  aiMRRShareOfTotal: number;
  blendedGrossMargin: number;
  priorMonthGrossMargin: number;
  planGrossMargin: number;
  aiGrossMargin: number;
  priorAIGrossMargin: number;
  topRedMetrics: Array<{ name: string; variancePct: number }>;
  topRootCause: string;
}

export function buildNarrativeUserPrompt(input: NarrativeInput): string {
  const { companyName, period, planMRR, actualMRR, planARR, actualARR, newMRR, expansionMRR, churnedMRR, aiMRR, aiMRRShareOfTotal, blendedGrossMargin, priorMonthGrossMargin, planGrossMargin, aiGrossMargin, priorAIGrossMargin, topRedMetrics, topRootCause } = input;
  const mrrVariancePct = ((actualMRR - planMRR) / Math.abs(planMRR) * 100).toFixed(1);
  const mrrVarianceAbs = (actualMRR - planMRR).toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  const aiMarginDelta = ((aiGrossMargin - priorAIGrossMargin) * 100).toFixed(1);
  const grossMarginDelta = ((blendedGrossMargin - priorMonthGrossMargin) * 100).toFixed(1);
  return `
Generate a board-ready financial narrative for ${companyName} for ${period}.

DATA:
- Plan MRR: ${planMRR.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
- Actual MRR: ${actualMRR.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })} (${mrrVariancePct}% vs. plan, ${mrrVarianceAbs} absolute)
- Plan ARR: ${planARR.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
- Actual ARR: ${actualARR.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
- New MRR: ${newMRR.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
- Expansion MRR: ${expansionMRR.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
- Churned MRR: ${churnedMRR.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })}
- AI MRR: ${aiMRR.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })} (${(aiMRRShareOfTotal * 100).toFixed(1)}% of total)
- Blended gross margin: ${(blendedGrossMargin * 100).toFixed(1)}% (plan: ${(planGrossMargin * 100).toFixed(1)}%, prior month: ${(priorMonthGrossMargin * 100).toFixed(1)}%, delta: ${grossMarginDelta}bps)
- AI gross margin: ${(aiGrossMargin * 100).toFixed(1)}% (prior month: ${(priorAIGrossMargin * 100).toFixed(1)}%, delta: ${aiMarginDelta}bps)
- Red metrics: ${topRedMetrics.map((m) => `${m.name} (${m.variancePct > 0 ? '+' : ''}${m.variancePct.toFixed(1)}%)`).join(', ')}
- Primary risk: ${topRootCause}

Follow the system prompt instructions exactly. Three paragraphs, under 250 words.
`.trim();
}
