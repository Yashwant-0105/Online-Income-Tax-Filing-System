/**
 * Tax Computation & Regime Comparison Engine
 * ------------------------------------------
 * Computes income tax liability under Old and New Tax Regimes using the
 * configurable assessment-year rules in config/taxRules.js.
 */

const { getTaxRulesForAY, DEFAULT_ASSESSMENT_YEAR } = require('../config/taxRules');

function toSafeNumber(val) {
  const n = Number(val);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
}

/**
 * Computes slab-by-slab tax breakdown for a given taxable income and slab table.
 */
function computeSlabTax(taxableIncome, slabs) {
  const breakdown = [];
  let totalSlabTax = 0;

  for (const slab of slabs) {
    const lower = slab.from;
    const upper = slab.to === null ? Infinity : slab.to;
    if (taxableIncome <= lower) {
      breakdown.push({
        label: slab.label,
        ratePercent: Math.round(slab.rate * 100),
        taxableAmount: 0,
        tax: 0,
      });
      continue;
    }
    const taxableInSlab = Math.min(taxableIncome, upper) - lower;
    const taxForSlab = Math.round(taxableInSlab * slab.rate);
    totalSlabTax += taxForSlab;
    breakdown.push({
      label: slab.label,
      ratePercent: Math.round(slab.rate * 100),
      taxableAmount: taxableInSlab,
      tax: taxForSlab,
    });
  }

  return { breakdown, totalSlabTax };
}

/**
 * Determines surcharge rate based on total taxable income.
 */
function computeSurcharge(taxAfterRebate, taxableIncome, surchargeBrackets) {
  let rate = 0;
  for (const bracket of surchargeBrackets) {
    const upper = bracket.to === null ? Infinity : bracket.to;
    if (taxableIncome > bracket.from && taxableIncome <= upper) {
      rate = bracket.rate;
      break;
    }
  }
  const surchargeAmount = Math.round(taxAfterRebate * rate);
  return { surchargeRatePercent: Math.round(rate * 100), surchargeAmount };
}

/**
 * Compute detailed tax breakdown for a single regime ('old' or 'new').
 */
function calculateForRegime(input, regimeKey = 'new') {
  const assessmentYear = input.assessmentYear || DEFAULT_ASSESSMENT_YEAR;
  const rules = getTaxRulesForAY(assessmentYear);
  const ageCategory = ['below60', 'senior60to79', 'superSenior80Plus'].includes(input.ageCategory)
    ? input.ageCategory
    : 'below60';

  const salaryIncome = toSafeNumber(input.salaryIncome);
  const housePropertyIncome = Number.isFinite(Number(input.housePropertyIncome))
    ? Math.round(Number(input.housePropertyIncome))
    : 0;
  const businessIncome = toSafeNumber(input.businessIncome);
  const capitalGains = toSafeNumber(input.capitalGains);
  const otherIncome = toSafeNumber(input.otherIncome);

  const grossTotalIncome = Math.max(
    0,
    salaryIncome + housePropertyIncome + businessIncome + capitalGains + otherIncome
  );

  const tdsPaid = toSafeNumber(input.tdsPaid);
  const advanceTaxPaid = toSafeNumber(input.advanceTaxPaid);
  const selfAssessmentTaxPaid = toSafeNumber(input.selfAssessmentTaxPaid);
  const totalTaxPaid = tdsPaid + advanceTaxPaid + selfAssessmentTaxPaid;

  const isOld = regimeKey === 'old';
  const regimeConfig = isOld ? rules.oldRegime : rules.newRegime;

  // Standard deduction applies only if salary income > 0
  const standardDeduction =
    salaryIncome > 0 ? Math.min(salaryIncome, regimeConfig.standardDeduction) : 0;

  // Chapter VI-A deductions
  let eligibleDeductions = 0;
  let deductionDetails = {
    standardDeduction,
    section80C: 0,
    section80D: 0,
    section80G: 0,
    otherDeductions: 0,
  };

  if (isOld) {
    // Support either individual section inputs or a combined eligibleDeductions override
    const hasSectionInputs =
      input.section80C !== undefined ||
      input.section80D !== undefined ||
      input.section80G !== undefined ||
      input.otherDeductions !== undefined;

    if (hasSectionInputs) {
      const cap80C = regimeConfig.deductionCaps.section_80c;
      const cap80D =
        ageCategory === 'below60'
          ? regimeConfig.deductionCaps.section_80d_below60
          : regimeConfig.deductionCaps.section_80d_senior;

      const s80C = Math.min(toSafeNumber(input.section80C), cap80C);
      const s80D = Math.min(toSafeNumber(input.section80D), cap80D);
      const s80G = toSafeNumber(input.section80G);
      const other = toSafeNumber(input.otherDeductions);

      deductionDetails.section80C = s80C;
      deductionDetails.section80D = s80D;
      deductionDetails.section80G = s80G;
      deductionDetails.otherDeductions = other;
      eligibleDeductions = s80C + s80D + s80G + other;
    } else {
      eligibleDeductions = toSafeNumber(input.eligibleDeductions);
      deductionDetails.otherDeductions = eligibleDeductions;
    }
  }

  const totalDeductions = Math.min(grossTotalIncome, standardDeduction + eligibleDeductions);
  const taxableIncome = Math.max(0, grossTotalIncome - totalDeductions);

  const slabs = isOld
    ? regimeConfig.slabsByAge[ageCategory] || regimeConfig.slabsByAge.below60
    : regimeConfig.slabs;

  const { breakdown: slabBreakdown, totalSlabTax } = computeSlabTax(taxableIncome, slabs);

  // Section 87A Rebate (applicable when taxableIncome <= maxTaxableIncome)
  let rebate87A = 0;
  if (taxableIncome <= regimeConfig.rebate87A.maxTaxableIncome) {
    rebate87A = Math.min(totalSlabTax, regimeConfig.rebate87A.maxRebate);
  }
  const taxAfterRebate = Math.max(0, totalSlabTax - rebate87A);

  // Surcharge
  const { surchargeRatePercent, surchargeAmount } = computeSurcharge(
    taxAfterRebate,
    taxableIncome,
    regimeConfig.surchargeBrackets
  );

  // Health & Education Cess (4%)
  const taxPlusSurcharge = taxAfterRebate + surchargeAmount;
  const cessAmount = Math.round(taxPlusSurcharge * rules.cessRate);

  const finalTaxLiability = taxPlusSurcharge + cessAmount;
  const netDifference = finalTaxLiability - totalTaxPaid; // positive = payable, negative = refund

  return {
    assessmentYear: rules.assessmentYear,
    financialYear: rules.financialYear,
    ruleLabel: rules.ruleLabel,
    disclaimer: rules.disclaimer,
    regime: isOld ? 'old' : 'new',
    regimeName: regimeConfig.name,
    ageCategory,
    incomeSummary: {
      salaryIncome,
      housePropertyIncome,
      businessIncome,
      capitalGains,
      otherIncome,
      grossTotalIncome,
    },
    deductionSummary: {
      ...deductionDetails,
      chapterVIATotal: eligibleDeductions,
      totalDeductions,
    },
    taxableIncome,
    slabBreakdown,
    taxBeforeRebate: totalSlabTax,
    rebate87A,
    taxAfterRebate,
    surchargeRatePercent,
    surchargeAmount,
    cessRatePercent: Math.round(rules.cessRate * 100),
    cessAmount,
    finalTaxLiability,
    taxesPaid: {
      tdsPaid,
      advanceTaxPaid,
      selfAssessmentTaxPaid,
      totalTaxPaid,
    },
    netTaxPayable: netDifference > 0 ? netDifference : 0,
    refundAmount: netDifference < 0 ? Math.abs(netDifference) : 0,
    settlementStatus:
      netDifference > 0 ? 'TAX_PAYABLE' : netDifference < 0 ? 'REFUND_DUE' : 'NIL_BALANCE',
  };
}

/**
 * Compare Old Tax Regime vs New Tax Regime side-by-side and recommend optimal regime.
 */
function compareRegimes(input) {
  const oldResult = calculateForRegime(input, 'old');
  const newResult = calculateForRegime(input, 'new');

  let recommendedRegime = 'new';
  let taxSavings = 0;
  let recommendationReason = '';

  if (oldResult.finalTaxLiability < newResult.finalTaxLiability) {
    recommendedRegime = 'old';
    taxSavings = newResult.finalTaxLiability - oldResult.finalTaxLiability;
    recommendationReason = `The Old Tax Regime saves ₹${taxSavings.toLocaleString('en-IN')} compared to the New Tax Regime due to your eligible deductions (₹${oldResult.deductionSummary.totalDeductions.toLocaleString('en-IN')}).`;
  } else if (newResult.finalTaxLiability < oldResult.finalTaxLiability) {
    recommendedRegime = 'new';
    taxSavings = oldResult.finalTaxLiability - newResult.finalTaxLiability;
    recommendationReason = `The New Tax Regime saves ₹${taxSavings.toLocaleString('en-IN')} compared to the Old Tax Regime because of lower slab rates and higher standard deduction/rebate limits.`;
  } else {
    recommendedRegime = 'new';
    taxSavings = 0;
    recommendationReason =
      'Both regimes result in identical tax liability. The New Tax Regime is recommended as it requires minimal deduction documentation.';
  }

  return {
    assessmentYear: oldResult.assessmentYear,
    financialYear: oldResult.financialYear,
    ruleLabel: oldResult.ruleLabel,
    disclaimer: oldResult.disclaimer,
    oldRegime: oldResult,
    newRegime: newResult,
    recommendedRegime,
    recommendedRegimeName: recommendedRegime === 'old' ? 'Old Tax Regime' : 'New Tax Regime',
    taxSavings,
    recommendationReason,
  };
}

module.exports = {
  calculateForRegime,
  compareRegimes,
};
