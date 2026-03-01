-- ============================================================
-- AIRTABLE PLG REVENUE INTELLIGENCE DASHBOARD
-- Supabase PostgreSQL Schema + Seed Data
-- ============================================================

-- Enable uuid-ossp extension for uuid_generate_v4()
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- TABLE 1: assumptions
-- All editable model inputs / levers
-- ============================================================
CREATE TABLE IF NOT EXISTS assumptions (
  id               UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  name             TEXT          NOT NULL UNIQUE,
  value            NUMERIC(18,6) NOT NULL,
  category         TEXT          NOT NULL CHECK (category IN ('conversion','expansion','churn','pricing','ai')),
  description      TEXT,
  min_value        NUMERIC(18,6),
  max_value        NUMERIC(18,6),
  default_value    NUMERIC(18,6) NOT NULL,
  created_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_assumptions_category ON assumptions (category);

-- Trigger: auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_assumptions_updated_at
  BEFORE UPDATE ON assumptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- TABLE 2: cohorts
-- Monthly cohort tracking by tier
-- ============================================================
CREATE TABLE IF NOT EXISTS cohorts (
  id                  UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  signup_month        DATE          NOT NULL,
  tier                TEXT          NOT NULL CHECK (tier IN ('free','team','business','enterprise')),
  starting_customers  INTEGER       NOT NULL CHECK (starting_customers >= 0),
  starting_mrr        NUMERIC(18,2) NOT NULL DEFAULT 0,
  avg_seats           NUMERIC(10,2) NOT NULL DEFAULT 1,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  UNIQUE (signup_month, tier)
);

CREATE INDEX idx_cohorts_signup_month ON cohorts (signup_month);
CREATE INDEX idx_cohorts_tier         ON cohorts (tier);

-- ============================================================
-- TABLE 3: monthly_metrics
-- Calculated outputs per cohort per month
-- ============================================================
CREATE TABLE IF NOT EXISTS monthly_metrics (
  id                  UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  cohort_id           UUID          NOT NULL REFERENCES cohorts(id) ON DELETE CASCADE,
  month_number        INTEGER       NOT NULL CHECK (month_number >= 0),
  customers_retained  INTEGER       NOT NULL DEFAULT 0,
  mrr_retained        NUMERIC(18,2) NOT NULL DEFAULT 0,
  expansion_mrr       NUMERIC(18,2) NOT NULL DEFAULT 0,
  contraction_mrr     NUMERIC(18,2) NOT NULL DEFAULT 0,
  churned_mrr         NUMERIC(18,2) NOT NULL DEFAULT 0,
  created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  UNIQUE (cohort_id, month_number)
);

CREATE INDEX idx_monthly_metrics_cohort_id    ON monthly_metrics (cohort_id);
CREATE INDEX idx_monthly_metrics_month_number ON monthly_metrics (month_number);

-- ============================================================
-- TABLE 4: scenarios
-- Bear / Base / Bull scenario definitions
-- ============================================================
CREATE TABLE IF NOT EXISTS scenarios (
  id                    UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  name                  TEXT          NOT NULL UNIQUE CHECK (name IN ('bear','base','bull')),
  description           TEXT,
  assumptions_overrides JSONB         NOT NULL DEFAULT '{}',
  created_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_scenarios_updated_at
  BEFORE UPDATE ON scenarios
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- TABLE 5: variance_reports
-- Plan vs. actual with AI-generated explanations
-- ============================================================
CREATE TABLE IF NOT EXISTS variance_reports (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  period          DATE          NOT NULL,
  metric_name     TEXT          NOT NULL,
  plan_value      NUMERIC(18,2) NOT NULL,
  actual_value    NUMERIC(18,2) NOT NULL,
  variance_pct    NUMERIC(10,4) NOT NULL,
  status          TEXT          NOT NULL CHECK (status IN ('green','yellow','red')),
  ai_explanation  TEXT,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  UNIQUE (period, metric_name)
);

CREATE INDEX idx_variance_reports_period ON variance_reports (period);
CREATE INDEX idx_variance_reports_status ON variance_reports (status);

-- ============================================================
-- SEED DATA: assumptions
-- Airtable-realistic default values
-- ============================================================
INSERT INTO assumptions (name, value, category, description, min_value, max_value, default_value) VALUES

-- CONVERSION assumptions
('monthly_free_signups',          15000,   'conversion', 'New free-tier organizations signing up per month',                             5000,    50000,   15000),
('free_to_paid_conversion_rate',  0.04,    'conversion', 'Share of free users converting to any paid tier within 90 days',               0.01,    0.12,    0.04),
('tier_dist_team',                0.70,    'conversion', 'Fraction of new paid converts landing on Team tier',                           0.40,    0.90,    0.70),
('tier_dist_business',            0.25,    'conversion', 'Fraction of new paid converts landing on Business tier',                       0.05,    0.45,    0.25),
('tier_dist_enterprise',          0.05,    'conversion', 'Fraction of new paid converts landing on Enterprise tier',                     0.01,    0.20,    0.05),

-- EXPANSION assumptions
('avg_starting_seats_team',       5,       'expansion',  'Average seat count at Team tier activation',                                   2,       20,      5),
('avg_starting_seats_business',   12,      'expansion',  'Average seat count at Business tier activation',                               5,       40,      12),
('avg_starting_seats_enterprise', 50,      'expansion',  'Average seat count at Enterprise tier activation',                             10,      500,     50),
('monthly_seat_expansion_team',   0.03,    'expansion',  'Month-over-month seat growth rate for Team cohorts',                           0.005,   0.10,    0.03),
('monthly_seat_expansion_biz',    0.05,    'expansion',  'Month-over-month seat growth rate for Business cohorts',                       0.01,    0.15,    0.05),
('monthly_seat_expansion_ent',    0.08,    'expansion',  'Month-over-month seat growth rate for Enterprise cohorts',                     0.02,    0.20,    0.08),
('annual_upgrade_team_to_biz',    0.10,    'expansion',  'Annual rate at which Team logos upgrade to Business',                          0.02,    0.30,    0.10),
('annual_upgrade_biz_to_ent',     0.05,    'expansion',  'Annual rate at which Business logos upgrade to Enterprise',                    0.01,    0.20,    0.05),

-- CHURN assumptions
('monthly_logo_churn_team',       0.03,    'churn',      'Monthly logo (customer) churn rate for Team tier',                             0.005,   0.08,    0.03),
('monthly_logo_churn_biz',        0.015,   'churn',      'Monthly logo churn rate for Business tier',                                    0.002,   0.05,    0.015),
('monthly_logo_churn_ent',        0.005,   'churn',      'Monthly logo churn rate for Enterprise tier',                                  0.001,   0.02,    0.005),

-- PRICING assumptions
('price_team_per_seat',           20,      'pricing',    'List price per seat per month on Team plan (USD)',                             15,      25,      20),
('price_business_per_seat',       45,      'pricing',    'List price per seat per month on Business plan (USD)',                         35,      55,      45),
('price_enterprise_per_seat',     85,      'pricing',    'Average realized price per seat per month on Enterprise (USD, blended)',       60,      120,     85),

-- AI assumptions
('ai_credit_adoption_rate',       0.30,    'ai',         'Share of paid users actively consuming AI credits each month',                 0.05,    0.80,    0.30),
('ai_revenue_per_active_user',    3.00,    'ai',         'Incremental MRR from AI per active-AI user (USD)',                             0.50,    10.00,   3.00),
('ai_inference_cost_per_credit',  0.002,   'ai',         'Variable cost to serve one AI credit (USD)',                                   0.0005,  0.005,   0.002),
('base_gross_margin',             0.92,    'ai',         'Gross margin on non-AI SaaS revenue (hosting + support loaded)',                0.80,    0.95,    0.92),
('ai_gross_margin',               0.65,    'ai',         'Gross margin on AI revenue (net of inference costs)',                          0.40,    0.80,    0.65)

ON CONFLICT (name) DO NOTHING;

-- ============================================================
-- SEED DATA: cohorts (Jan-Jun 2025)
-- ============================================================
INSERT INTO cohorts (signup_month, tier, starting_customers, starting_mrr, avg_seats) VALUES
-- January 2025 cohort
('2025-01-01', 'free',       10500,      0,          1),
('2025-01-01', 'team',         420,  42000,          5),
('2025-01-01', 'business',     150,  81000,         12),
('2025-01-01', 'enterprise',    30, 127500,         50),
-- February 2025 cohort
('2025-02-01', 'free',       11000,      0,          1),
('2025-02-01', 'team',         440,  44000,          5),
('2025-02-01', 'business',     157,  84780,         12),
('2025-02-01', 'enterprise',    31, 131750,         50),
-- March 2025 cohort
('2025-03-01', 'free',       11500,      0,          1),
('2025-03-01', 'team',         460,  46000,          5),
('2025-03-01', 'business',     164,  88560,         12),
('2025-03-01', 'enterprise',    32, 136000,         50),
-- April 2025 cohort
('2025-04-01', 'free',       12000,      0,          1),
('2025-04-01', 'team',         480,  48000,          5),
('2025-04-01', 'business',     171,  92340,         12),
('2025-04-01', 'enterprise',    34, 144500,         50),
-- May 2025 cohort
('2025-05-01', 'free',       12500,      0,          1),
('2025-05-01', 'team',         500,  50000,          5),
('2025-05-01', 'business',     178,  96120,         12),
('2025-05-01', 'enterprise',    35, 148750,         50),
-- June 2025 cohort
('2025-06-01', 'free',       13000,      0,          1),
('2025-06-01', 'team',         520,  52000,          5),
('2025-06-01', 'business',     185,  99900,         12),
('2025-06-01', 'enterprise',    37, 157250,         50)
ON CONFLICT (signup_month, tier) DO NOTHING;

-- ============================================================
-- SEED DATA: scenarios
-- ============================================================
INSERT INTO scenarios (name, description, assumptions_overrides) VALUES

('bear',
 'AI Cannibalizes Margins, Growth Slows',
 '{"free_to_paid_conversion_rate": 0.03, "monthly_seat_expansion_team": 0.02, "monthly_seat_expansion_biz": 0.03, "monthly_seat_expansion_ent": 0.05, "ai_credit_adoption_rate": 0.50, "ai_revenue_per_active_user": 1.50, "ai_inference_cost_per_credit": 0.0026, "base_gross_margin": 0.78, "ai_gross_margin": 0.45, "monthly_logo_churn_team": 0.04, "monthly_logo_churn_biz": 0.02, "monthly_logo_churn_ent": 0.008, "implied_nrr": 1.35}'::jsonb),

('base',
 'Steady State, AI Adds Incremental Value',
 '{"free_to_paid_conversion_rate": 0.04, "monthly_seat_expansion_team": 0.03, "monthly_seat_expansion_biz": 0.05, "monthly_seat_expansion_ent": 0.08, "ai_credit_adoption_rate": 0.35, "ai_revenue_per_active_user": 3.00, "ai_inference_cost_per_credit": 0.002, "base_gross_margin": 0.85, "ai_gross_margin": 0.65, "monthly_logo_churn_team": 0.03, "monthly_logo_churn_biz": 0.015, "monthly_logo_churn_ent": 0.005, "implied_nrr": 1.55}'::jsonb),

('bull',
 'AI Becomes Primary Expansion Lever',
 '{"free_to_paid_conversion_rate": 0.055, "monthly_seat_expansion_team": 0.04, "monthly_seat_expansion_biz": 0.07, "monthly_seat_expansion_ent": 0.10, "ai_credit_adoption_rate": 0.60, "ai_revenue_per_active_user": 5.00, "ai_inference_cost_per_credit": 0.0018, "base_gross_margin": 0.88, "ai_gross_margin": 0.72, "monthly_logo_churn_team": 0.025, "monthly_logo_churn_biz": 0.012, "monthly_logo_churn_ent": 0.003, "implied_nrr": 1.75}'::jsonb)

ON CONFLICT (name) DO NOTHING;

-- ============================================================
-- SEED DATA: variance_reports (sample Jan-Mar 2025)
-- ============================================================
INSERT INTO variance_reports (period, metric_name, plan_value, actual_value, variance_pct, status, ai_explanation) VALUES

('2025-01-01', 'total_mrr',            39833333, 39416000, -1.0473, 'green',
 'MRR finished 1.0% below plan. Volume was in line; minor shortfall from slower Enterprise seat ramp in the first two weeks of January.'),

('2025-01-01', 'new_mrr',              1650000,  1720000,   4.2424, 'green',
 'New MRR beat by 4.2% free-to-paid conversion held at 4.1% vs. 4.0% plan. Team tier overperformed; Enterprise pipeline slipped one deal to February.'),

('2025-01-01', 'expansion_mrr',        890000,   810000,   -8.9888, 'yellow',
 'Expansion came in 9.0% below plan. Business cohort seat adds decelerated in Jan; seat expansion tracking back toward plan in February pipeline.'),

('2025-01-01', 'logo_churn_rate',      0.025,    0.027,     8.0000, 'yellow',
 'Logo churn was 2.7% vs. 2.5% plan. Elevated churn concentrated in <6-month Team cohorts with low activation scores. CSM playbook intervention underway.'),

('2025-02-01', 'total_mrr',            41100000, 42380000,  3.1143, 'green',
 'February MRR beat plan by 3.1%. Enterprise deal that slipped from January closed in first week; AI credit consumption grew 12% sequentially.'),

('2025-02-01', 'ai_mrr',               980000,   1145000,  16.8367, 'red',
 'AI MRR beat plan by 16.8%. Adoption rate reached 36.2% vs. 30% plan, driven by Airtable AI automation launch. Inference costs increased proportionally net AI margin held at 63%.'),

('2025-03-01', 'total_mrr',            42400000, 43100000,  1.6509, 'green',
 'MRR slightly above plan. Blended margin improved 40bps to 85.4% as infrastructure unit economics improved with volume scale.')

ON CONFLICT (period, metric_name) DO NOTHING;