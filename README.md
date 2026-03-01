# Airtable PLG Revenue Intelligence Dashboard

Description: AI-powered self-serve revenue modeling tool modeled on Airtable's PLG business model

## Features
- PLG funnel model with real-time conversion calculations
- Cohort-based NRR/GRR analysis with heatmap visualization
- Interactive expansion simulator with 10+ adjustable parameters
- Scenario planner (bear/base/bull) with 12-month projections
- AI-generated board narratives via Claude API
- Variance analysis with root cause detection and waterfall charts
- Natural language financial queries ("What happens if conversion drops to 2%?")

## Tech Stack
- **Frontend**: React 18, TypeScript (strict mode), Tailwind CSS, Shadcn/UI
- **Charts**: Recharts
- **Backend**: Supabase (PostgreSQL, Auth, Edge Functions)
- **AI**: Claude API (Anthropic) via Supabase Edge Functions
- **Hosting**: Vercel (auto-deploys from GitHub)

## Data Sources
Built using publicly available Airtable metrics:
- ARR: $478M (2024 est.)
- Enterprise NRR: 170%
- Gross Margins: ~90%
- Paying Companies: 166,000
- Pricing: Free ($0), Team ($20/user/mo), Business ($45/user/mo), Enterprise (custom)

## Architecture
```
User → React Dashboard → Supabase PostgreSQL (data persistence)
                       → Supabase Edge Functions → Claude API (AI narratives)
                       → Client-side calculation engine (TypeScript)
```

### Calculation Engine (`src/lib/calculations/`)
- `types.ts` — Strongly-typed financial interfaces
- `plg-funnel.ts` — PLG conversion funnel calculations
- `cohort-engine.ts` — Cohort retention, expansion, NRR/GRR
- `scenario-engine.ts` — Bear/Base/Bull projections with valuation
- `variance-engine.ts` — Plan vs actual with root cause categorization

### AI Layer (`supabase/functions/`)
- `generate-narrative` — Board-ready financial summaries
- `explain-variance` — Auto-generated variance explanations
- `ask-question` — Natural language financial queries

## Setup

### Prerequisites
- Node.js 18+
- Supabase account
- Anthropic API key (for AI features)

### Local Development
```bash
git clone https://github.com/jainjainam14jj/airtable-plg-intelligence.git
cd airtable-plg-intelligence
npm install
```

Create `.env.local`:
```
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

```bash
npm run dev
```

### Supabase Setup
1. Create a new Supabase project
2. Run the SQL migrations in `supabase/migrations/`
3. Deploy Edge Functions: `supabase functions deploy`
4. Add `ANTHROPIC_API_KEY` to Edge Function secrets

### Vercel Deployment
1. Import repo at vercel.com
2. Add environment variables:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Deploy — auto-deploys on every push to main

## Pages
1. **Overview** — KPI cards, MRR trends, ARR split, conversion funnel, AI insights
2. **Cohort Analysis** — Retention heatmap, cohort curves, NRR/GRR benchmarks
3. **Expansion Simulator** — Interactive sliders with real-time 12-month projections
4. **Scenario Planner** — Bear/Base/Bull with comparison table and valuation
5. **Variance Analysis** — Plan vs Actual with waterfall bridge and AI explanations
6. **AI Narratives** — Board update generation, natural language Q&A

## Disclaimer
This is an educational/portfolio project built by a Masters in Finance student. It is not affiliated with, endorsed by, or connected to Airtable, Inc. All data used is publicly available.

## License
MIT

## Author
**Jainam Jain** — Masters in Finance, Babson College
- Building at the intersection of AI and finance
- [LinkedIn](https://linkedin.com/in/jainamjain14jj)
