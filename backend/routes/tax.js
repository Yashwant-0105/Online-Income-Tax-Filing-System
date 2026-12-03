const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { getTaxRulesForAY, getSupportedAssessmentYears, DEFAULT_ASSESSMENT_YEAR } = require('../config/taxRules');
const { calculateForRegime, compareRegimes } = require('../services/taxEngine');

// GET /api/tax/rules
router.get('/rules', (req, res, next) => {
  try {
    const assessmentYear = req.query.assessmentYear || DEFAULT_ASSESSMENT_YEAR;
    const rules = getTaxRulesForAY(assessmentYear);
    res.json({
      supportedYears: getSupportedAssessmentYears(),
      rules,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/tax/calculate
router.post('/calculate', (req, res, next) => {
  try {
    const regime = req.body.regime === 'old' ? 'old' : 'new';
    const result = calculateForRegime(req.body, regime);

    if (req.body.saveSnapshot) {
      const comparison = compareRegimes(req.body);
      const selected = regime === 'old' ? comparison.oldRegime : comparison.newRegime;
      db.run(
        `INSERT INTO tax_calculations (
          taxpayer_id, assessment_year, selected_regime, gross_total_income,
          total_deductions, taxable_income, old_regime_tax, new_regime_tax,
          recommended_regime, net_payable_or_refund, breakdown_json
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          selected.assessmentYear,
          regime,
          selected.incomeSummary.grossTotalIncome,
          selected.deductionSummary.totalDeductions,
          selected.taxableIncome,
          comparison.oldRegime.finalTaxLiability,
          comparison.newRegime.finalTaxLiability,
          comparison.recommendedRegime,
          selected.refundAmount > 0 ? -selected.refundAmount : selected.netTaxPayable,
          JSON.stringify(selected),
        ]
      );
    }

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// POST /api/tax/compare
router.post('/compare', (req, res, next) => {
  try {
    const comparison = compareRegimes(req.body);
    const recommended =
      comparison.recommendedRegime === 'old' ? comparison.oldRegime : comparison.newRegime;

    if (req.body.saveSnapshot !== false) {
      db.run(
        `INSERT INTO tax_calculations (
          taxpayer_id, assessment_year, selected_regime, gross_total_income,
          total_deductions, taxable_income, old_regime_tax, new_regime_tax,
          recommended_regime, net_payable_or_refund, breakdown_json
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          comparison.assessmentYear,
          comparison.recommendedRegime,
          recommended.incomeSummary.grossTotalIncome,
          recommended.deductionSummary.totalDeductions,
          recommended.taxableIncome,
          comparison.oldRegime.finalTaxLiability,
          comparison.newRegime.finalTaxLiability,
          comparison.recommendedRegime,
          recommended.refundAmount > 0 ? -recommended.refundAmount : recommended.netTaxPayable,
          JSON.stringify(comparison),
        ]
      );
    }

    res.json(comparison);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
