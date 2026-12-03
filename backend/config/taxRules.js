/**
 * Configurable Demonstration Tax Rule Configuration
 * -------------------------------------------------
 * Decouples tax slabs, standard deductions, rebates, surcharges, and cess rates
 * from calculation logic so new Assessment Years can be added without modifying
 * the tax engine (SRS Section 3.3.5 Reusability Requirement).
 *
 * NOTE: These rules are a clearly labelled demonstration configuration for an
 * academic prototype and must not be represented as official ITD calculations.
 */

const TAX_RULES = {
  'AY 2026-27': {
    assessmentYear: 'AY 2026-27',
    financialYear: 'FY 2025-26',
    ruleLabel: 'Demonstration Tax Rules — AY 2026-27 (FY 2025-26)',
    isPrototypeDemo: true,
    disclaimer:
      'Simulated prototype tax computation using configurable demonstration rules. Not an official Income Tax Department calculation.',
    filingDeadline: '2026-07-31',
    cessRate: 0.04,
    oldRegime: {
      name: 'Old Tax Regime',
      standardDeduction: 50000,
      rebate87A: {
        maxTaxableIncome: 500000,
        maxRebate: 12500,
      },
      deductionCaps: {
        section_80c: 150000,
        section_80d_below60: 25000,
        section_80d_senior: 50000,
        section_80g: null,
        other_deductions: null,
      },
      slabsByAge: {
        below60: [
          { from: 0, to: 250000, rate: 0, label: 'Up to ₹2,50,000' },
          { from: 250000, to: 500000, rate: 0.05, label: '₹2,50,001 – ₹5,00,000' },
          { from: 500000, to: 1000000, rate: 0.20, label: '₹5,00,001 – ₹10,00,000' },
          { from: 1000000, to: null, rate: 0.30, label: 'Above ₹10,00,000' },
        ],
        senior60to79: [
          { from: 0, to: 300000, rate: 0, label: 'Up to ₹3,00,000' },
          { from: 300000, to: 500000, rate: 0.05, label: '₹3,00,001 – ₹5,00,000' },
          { from: 500000, to: 1000000, rate: 0.20, label: '₹5,00,001 – ₹10,00,000' },
          { from: 1000000, to: null, rate: 0.30, label: 'Above ₹10,00,000' },
        ],
        superSenior80Plus: [
          { from: 0, to: 500000, rate: 0, label: 'Up to ₹5,00,000' },
          { from: 500000, to: 1000000, rate: 0.20, label: '₹5,00,001 – ₹10,00,000' },
          { from: 1000000, to: null, rate: 0.30, label: 'Above ₹10,00,000' },
        ],
      },
      surchargeBrackets: [
        { from: 0, to: 5000000, rate: 0 },
        { from: 5000000, to: 10000000, rate: 0.10 },
        { from: 10000000, to: 20000000, rate: 0.15 },
        { from: 20000000, to: 50000000, rate: 0.25 },
        { from: 50000000, to: null, rate: 0.37 },
      ],
    },
    newRegime: {
      name: 'New Tax Regime',
      standardDeduction: 75000,
      rebate87A: {
        maxTaxableIncome: 1200000,
        maxRebate: 60000,
      },
      deductionCaps: {
        section_80c: 0,
        section_80d_below60: 0,
        section_80d_senior: 0,
        section_80g: 0,
        other_deductions: 0,
      },
      slabs: [
        { from: 0, to: 400000, rate: 0, label: 'Up to ₹4,00,000' },
        { from: 400000, to: 800000, rate: 0.05, label: '₹4,00,001 – ₹8,00,000' },
        { from: 800000, to: 1200000, rate: 0.10, label: '₹8,00,001 – ₹12,00,000' },
        { from: 1200000, to: 1600000, rate: 0.15, label: '₹12,00,001 – ₹16,00,000' },
        { from: 1600000, to: 2000000, rate: 0.20, label: '₹16,00,001 – ₹20,00,000' },
        { from: 2000000, to: 2400000, rate: 0.25, label: '₹20,00,001 – ₹24,00,000' },
        { from: 2400000, to: null, rate: 0.30, label: 'Above ₹24,00,000' },
      ],
      surchargeBrackets: [
        { from: 0, to: 5000000, rate: 0 },
        { from: 5000000, to: 10000000, rate: 0.10 },
        { from: 10000000, to: 20000000, rate: 0.15 },
        { from: 20000000, to: null, rate: 0.25 },
      ],
    },
  },

  'AY 2025-26': {
    assessmentYear: 'AY 2025-26',
    financialYear: 'FY 2024-25',
    ruleLabel: 'Demonstration Tax Rules — AY 2025-26 (FY 2024-25)',
    isPrototypeDemo: true,
    disclaimer:
      'Simulated prototype tax computation using configurable demonstration rules. Not an official Income Tax Department calculation.',
    filingDeadline: '2025-07-31',
    cessRate: 0.04,
    oldRegime: {
      name: 'Old Tax Regime',
      standardDeduction: 50000,
      rebate87A: {
        maxTaxableIncome: 500000,
        maxRebate: 12500,
      },
      deductionCaps: {
        section_80c: 150000,
        section_80d_below60: 25000,
        section_80d_senior: 50000,
        section_80g: null,
        other_deductions: null,
      },
      slabsByAge: {
        below60: [
          { from: 0, to: 250000, rate: 0, label: 'Up to ₹2,50,000' },
          { from: 250000, to: 500000, rate: 0.05, label: '₹2,50,001 – ₹5,00,000' },
          { from: 500000, to: 1000000, rate: 0.20, label: '₹5,00,001 – ₹10,00,000' },
          { from: 1000000, to: null, rate: 0.30, label: 'Above ₹10,00,000' },
        ],
        senior60to79: [
          { from: 0, to: 300000, rate: 0, label: 'Up to ₹3,00,000' },
          { from: 300000, to: 500000, rate: 0.05, label: '₹3,00,001 – ₹5,00,000' },
          { from: 500000, to: 1000000, rate: 0.20, label: '₹5,00,001 – ₹10,00,000' },
          { from: 1000000, to: null, rate: 0.30, label: 'Above ₹10,00,000' },
        ],
        superSenior80Plus: [
          { from: 0, to: 500000, rate: 0, label: 'Up to ₹5,00,000' },
          { from: 500000, to: 1000000, rate: 0.20, label: '₹5,00,001 – ₹10,00,000' },
          { from: 1000000, to: null, rate: 0.30, label: 'Above ₹10,00,000' },
        ],
      },
      surchargeBrackets: [
        { from: 0, to: 5000000, rate: 0 },
        { from: 5000000, to: 10000000, rate: 0.10 },
        { from: 10000000, to: 20000000, rate: 0.15 },
        { from: 20000000, to: 50000000, rate: 0.25 },
        { from: 50000000, to: null, rate: 0.37 },
      ],
    },
    newRegime: {
      name: 'New Tax Regime',
      standardDeduction: 75000,
      rebate87A: {
        maxTaxableIncome: 700000,
        maxRebate: 25000,
      },
      deductionCaps: {
        section_80c: 0,
        section_80d_below60: 0,
        section_80d_senior: 0,
        section_80g: 0,
        other_deductions: 0,
      },
      slabs: [
        { from: 0, to: 300000, rate: 0, label: 'Up to ₹3,00,000' },
        { from: 300000, to: 700000, rate: 0.05, label: '₹3,00,001 – ₹7,00,000' },
        { from: 700000, to: 1000000, rate: 0.10, label: '₹7,00,001 – ₹10,00,000' },
        { from: 1000000, to: 1200000, rate: 0.15, label: '₹10,00,001 – ₹12,00,000' },
        { from: 1200000, to: 1500000, rate: 0.20, label: '₹12,00,001 – ₹15,00,000' },
        { from: 1500000, to: null, rate: 0.30, label: 'Above ₹15,00,000' },
      ],
      surchargeBrackets: [
        { from: 0, to: 5000000, rate: 0 },
        { from: 5000000, to: 10000000, rate: 0.10 },
        { from: 10000000, to: 20000000, rate: 0.15 },
        { from: 20000000, to: null, rate: 0.25 },
      ],
    },
  },

  'AY 2024-25': {
    assessmentYear: 'AY 2024-25',
    financialYear: 'FY 2023-24',
    ruleLabel: 'Demonstration Tax Rules — AY 2024-25 (FY 2023-24)',
    isPrototypeDemo: true,
    disclaimer:
      'Simulated prototype tax computation using configurable demonstration rules. Not an official Income Tax Department calculation.',
    filingDeadline: '2024-07-31',
    cessRate: 0.04,
    oldRegime: {
      name: 'Old Tax Regime',
      standardDeduction: 50000,
      rebate87A: {
        maxTaxableIncome: 500000,
        maxRebate: 12500,
      },
      deductionCaps: {
        section_80c: 150000,
        section_80d_below60: 25000,
        section_80d_senior: 50000,
        section_80g: null,
        other_deductions: null,
      },
      slabsByAge: {
        below60: [
          { from: 0, to: 250000, rate: 0, label: 'Up to ₹2,50,000' },
          { from: 250000, to: 500000, rate: 0.05, label: '₹2,50,001 – ₹5,00,000' },
          { from: 500000, to: 1000000, rate: 0.20, label: '₹5,00,001 – ₹10,00,000' },
          { from: 1000000, to: null, rate: 0.30, label: 'Above ₹10,00,000' },
        ],
        senior60to79: [
          { from: 0, to: 300000, rate: 0, label: 'Up to ₹3,00,000' },
          { from: 300000, to: 500000, rate: 0.05, label: '₹3,00,001 – ₹5,00,000' },
          { from: 500000, to: 1000000, rate: 0.20, label: '₹5,00,001 – ₹10,00,000' },
          { from: 1000000, to: null, rate: 0.30, label: 'Above ₹10,00,000' },
        ],
        superSenior80Plus: [
          { from: 0, to: 500000, rate: 0, label: 'Up to ₹5,00,000' },
          { from: 500000, to: 1000000, rate: 0.20, label: '₹5,00,001 – ₹10,00,000' },
          { from: 1000000, to: null, rate: 0.30, label: 'Above ₹10,00,000' },
        ],
      },
      surchargeBrackets: [
        { from: 0, to: 5000000, rate: 0 },
        { from: 5000000, to: 10000000, rate: 0.10 },
        { from: 10000000, to: 20000000, rate: 0.15 },
        { from: 20000000, to: 50000000, rate: 0.25 },
        { from: 50000000, to: null, rate: 0.37 },
      ],
    },
    newRegime: {
      name: 'New Tax Regime',
      standardDeduction: 50000,
      rebate87A: {
        maxTaxableIncome: 700000,
        maxRebate: 25000,
      },
      deductionCaps: {
        section_80c: 0,
        section_80d_below60: 0,
        section_80d_senior: 0,
        section_80g: 0,
        other_deductions: 0,
      },
      slabs: [
        { from: 0, to: 300000, rate: 0, label: 'Up to ₹3,00,000' },
        { from: 300000, to: 600000, rate: 0.05, label: '₹3,00,001 – ₹6,00,000' },
        { from: 600000, to: 900000, rate: 0.10, label: '₹6,00,001 – ₹9,00,000' },
        { from: 900000, to: 1200000, rate: 0.15, label: '₹9,00,001 – ₹12,00,000' },
        { from: 1200000, to: 1500000, rate: 0.20, label: '₹12,00,001 – ₹15,00,000' },
        { from: 1500000, to: null, rate: 0.30, label: 'Above ₹15,00,000' },
      ],
      surchargeBrackets: [
        { from: 0, to: 5000000, rate: 0 },
        { from: 5000000, to: 10000000, rate: 0.10 },
        { from: 10000000, to: 20000000, rate: 0.15 },
        { from: 20000000, to: null, rate: 0.25 },
      ],
    },
  },
};

const DEFAULT_ASSESSMENT_YEAR = 'AY 2026-27';

/**
 * Retrieve validated rule set for an assessment year.
 */
function getTaxRulesForAY(assessmentYear = DEFAULT_ASSESSMENT_YEAR) {
  const rules = TAX_RULES[assessmentYear];
  if (!rules) {
    const supported = Object.keys(TAX_RULES).join(', ');
    const err = new Error(`Unsupported Assessment Year "${assessmentYear}". Supported: ${supported}`);
    err.statusCode = 400;
    throw err;
  }
  return rules;
}

function getSupportedAssessmentYears() {
  return Object.values(TAX_RULES).map((r) => ({
    assessmentYear: r.assessmentYear,
    financialYear: r.financialYear,
    ruleLabel: r.ruleLabel,
    filingDeadline: r.filingDeadline,
    isPrototypeDemo: r.isPrototypeDemo,
  }));
}

module.exports = {
  TAX_RULES,
  DEFAULT_ASSESSMENT_YEAR,
  getTaxRulesForAY,
  getSupportedAssessmentYears,
};
