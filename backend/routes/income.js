const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { DEFAULT_ASSESSMENT_YEAR, getTaxRulesForAY } = require('../config/taxRules');
const { compareRegimes } = require('../services/taxEngine');

// GET /api/income
router.get('/', (req, res, next) => {
  try {
    const assessmentYear = req.query.assessmentYear || DEFAULT_ASSESSMENT_YEAR;
    const rules = getTaxRulesForAY(assessmentYear);
    const profile = db.get('SELECT * FROM taxpayer_profile WHERE id = 1');

    const income = db.get(
      'SELECT * FROM income_details WHERE taxpayer_id = 1 AND assessment_year = ?',
      [assessmentYear]
    ) || {
      assessment_year: assessmentYear,
      financial_year: rules.financialYear,
      salary_income: 0,
      house_property_income: 0,
      business_income: 0,
      capital_gains: 0,
      other_income: 0,
      tds_paid: 0,
      advance_tax_paid: 0,
      self_assessment_tax_paid: 0,
      house_property_count: 1,
      is_presumptive_business: 0,
      employer_name: '',
      employer_tan: '',
    };

    const deductions = db.get(
      'SELECT * FROM deductions WHERE taxpayer_id = 1 AND assessment_year = ?',
      [assessmentYear]
    ) || {
      assessment_year: assessmentYear,
      section_80c: 0,
      section_80d: 0,
      section_80g: 0,
      other_deductions: 0,
    };

    const comparison = compareRegimes({
      assessmentYear,
      ageCategory: profile?.age_category || 'below60',
      salaryIncome: income.salary_income,
      housePropertyIncome: income.house_property_income,
      businessIncome: income.business_income,
      capitalGains: income.capital_gains,
      otherIncome: income.other_income,
      section80C: deductions.section_80c,
      section80D: deductions.section_80d,
      section80G: deductions.section_80g,
      otherDeductions: deductions.other_deductions,
      tdsPaid: income.tds_paid,
      advanceTaxPaid: income.advance_tax_paid,
      selfAssessmentTaxPaid: income.self_assessment_tax_paid,
    });

    res.json({
      assessmentYear,
      financialYear: rules.financialYear,
      income,
      deductions,
      totals: {
        grossTotalIncome: comparison.oldRegime.incomeSummary.grossTotalIncome,
        oldRegimeDeductions: comparison.oldRegime.deductionSummary.totalDeductions,
        oldRegimeTaxableIncome: comparison.oldRegime.taxableIncome,
        newRegimeDeductions: comparison.newRegime.deductionSummary.totalDeductions,
        newRegimeTaxableIncome: comparison.newRegime.taxableIncome,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/income
router.post('/', (req, res, next) => {
  try {
    const assessmentYear = req.body.assessmentYear || DEFAULT_ASSESSMENT_YEAR;
    const rules = getTaxRulesForAY(assessmentYear);
    const profile = db.get('SELECT * FROM taxpayer_profile WHERE id = 1');

    const fields = {
      salary_income: Number(req.body.salary_income),
      house_property_income: Number(req.body.house_property_income),
      business_income: Number(req.body.business_income),
      capital_gains: Number(req.body.capital_gains),
      other_income: Number(req.body.other_income),
      tds_paid: Number(req.body.tds_paid),
      advance_tax_paid: Number(req.body.advance_tax_paid),
      self_assessment_tax_paid: Number(req.body.self_assessment_tax_paid || 0),
      section_80c: Number(req.body.section_80c),
      section_80d: Number(req.body.section_80d),
      section_80g: Number(req.body.section_80g),
      other_deductions: Number(req.body.other_deductions),
    };

    const fieldErrors = {};
    for (const [k, v] of Object.entries(fields)) {
      if (!Number.isFinite(v)) {
        fieldErrors[k] = 'Must be a valid numeric amount.';
      } else if (k !== 'house_property_income' && v < 0) {
        fieldErrors[k] = 'Amount cannot be negative.';
      } else if (k === 'house_property_income' && v < -200000) {
        fieldErrors[k] = 'House property loss set-off is capped at -₹2,00,000.';
      }
    }

    if (fields.section_80c > 150000) {
      fieldErrors.section_80c = 'Section 80C deduction limit is ₹1,50,000 under Old Regime.';
    }
    if (fields.section_80d > 100000) {
      fieldErrors.section_80d = 'Section 80D claim cannot exceed ₹1,00,000.';
    }

    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).json({ error: 'Invalid income or deduction values.', fieldErrors });
    }

    const housePropertyCount = Math.max(0, Math.round(Number(req.body.house_property_count) || 1));
    const isPresumptiveBusiness = req.body.is_presumptive_business ? 1 : 0;

    const existingIncome = db.get(
      'SELECT id FROM income_details WHERE taxpayer_id = 1 AND assessment_year = ?',
      [assessmentYear]
    );

    if (existingIncome) {
      db.run(
        `UPDATE income_details
         SET salary_income = ?, house_property_income = ?, business_income = ?,
             capital_gains = ?, other_income = ?, tds_paid = ?, advance_tax_paid = ?,
             self_assessment_tax_paid = ?, house_property_count = ?, is_presumptive_business = ?,
             employer_name = COALESCE(?, employer_name), employer_tan = COALESCE(?, employer_tan),
             updated_at = datetime('now')
         WHERE id = ?`,
        [
          Math.round(fields.salary_income),
          Math.round(fields.house_property_income),
          Math.round(fields.business_income),
          Math.round(fields.capital_gains),
          Math.round(fields.other_income),
          Math.round(fields.tds_paid),
          Math.round(fields.advance_tax_paid),
          Math.round(fields.self_assessment_tax_paid),
          housePropertyCount,
          isPresumptiveBusiness,
          req.body.employer_name || null,
          req.body.employer_tan || null,
          existingIncome.id,
        ]
      );
    } else {
      db.run(
        `INSERT INTO income_details (
          taxpayer_id, assessment_year, financial_year,
          salary_income, house_property_income, business_income, capital_gains, other_income,
          tds_paid, advance_tax_paid, self_assessment_tax_paid,
          house_property_count, is_presumptive_business, employer_name, employer_tan
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          assessmentYear,
          rules.financialYear,
          Math.round(fields.salary_income),
          Math.round(fields.house_property_income),
          Math.round(fields.business_income),
          Math.round(fields.capital_gains),
          Math.round(fields.other_income),
          Math.round(fields.tds_paid),
          Math.round(fields.advance_tax_paid),
          Math.round(fields.self_assessment_tax_paid),
          housePropertyCount,
          isPresumptiveBusiness,
          req.body.employer_name || '',
          req.body.employer_tan || '',
        ]
      );
    }

    const existingDed = db.get(
      'SELECT id FROM deductions WHERE taxpayer_id = 1 AND assessment_year = ?',
      [assessmentYear]
    );

    if (existingDed) {
      db.run(
        `UPDATE deductions
         SET section_80c = ?, section_80d = ?, section_80g = ?, other_deductions = ?, updated_at = datetime('now')
         WHERE id = ?`,
        [
          Math.round(fields.section_80c),
          Math.round(fields.section_80d),
          Math.round(fields.section_80g),
          Math.round(fields.other_deductions),
          existingDed.id,
        ]
      );
    } else {
      db.run(
        `INSERT INTO deductions (taxpayer_id, assessment_year, section_80c, section_80d, section_80g, other_deductions)
         VALUES (1, ?, ?, ?, ?, ?)`,
        [
          assessmentYear,
          Math.round(fields.section_80c),
          Math.round(fields.section_80d),
          Math.round(fields.section_80g),
          Math.round(fields.other_deductions),
        ]
      );
    }

    const comparison = compareRegimes({
      assessmentYear,
      ageCategory: profile?.age_category || 'below60',
      salaryIncome: fields.salary_income,
      housePropertyIncome: fields.house_property_income,
      businessIncome: fields.business_income,
      capitalGains: fields.capital_gains,
      otherIncome: fields.other_income,
      section80C: fields.section_80c,
      section80D: fields.section_80d,
      section80G: fields.section_80g,
      otherDeductions: fields.other_deductions,
      tdsPaid: fields.tds_paid,
      advanceTaxPaid: fields.advance_tax_paid,
      selfAssessmentTaxPaid: fields.self_assessment_tax_paid,
    });

    res.json({
      message: `Income and deduction details saved for ${assessmentYear}.`,
      totals: {
        grossTotalIncome: comparison.oldRegime.incomeSummary.grossTotalIncome,
        oldRegimeDeductions: comparison.oldRegime.deductionSummary.totalDeductions,
        oldRegimeTaxableIncome: comparison.oldRegime.taxableIncome,
        newRegimeDeductions: comparison.newRegime.deductionSummary.totalDeductions,
        newRegimeTaxableIncome: comparison.newRegime.taxableIncome,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
