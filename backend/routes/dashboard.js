const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { DEFAULT_ASSESSMENT_YEAR, getTaxRulesForAY, getSupportedAssessmentYears } = require('../config/taxRules');
const { compareRegimes } = require('../services/taxEngine');
const { recommendItrForm } = require('../services/itrRecommender');

// GET /api/dashboard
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
    };

    const deductions = db.get(
      'SELECT * FROM deductions WHERE taxpayer_id = 1 AND assessment_year = ?',
      [assessmentYear]
    ) || {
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

    const recommendedResult =
      comparison.recommendedRegime === 'old' ? comparison.oldRegime : comparison.newRegime;

    const latestReturn = db.get(
      `SELECT * FROM itr_returns
       WHERE taxpayer_id = 1 AND assessment_year = ?
       ORDER BY id DESC LIMIT 1`,
      [assessmentYear]
    );

    const latestRefund = db.get(
      `SELECT * FROM refund_records
       WHERE taxpayer_id = 1 AND assessment_year = ?
       ORDER BY id DESC LIMIT 1`,
      [assessmentYear]
    ) || db.get('SELECT * FROM refund_records WHERE taxpayer_id = 1 ORDER BY id DESC LIMIT 1');

    const form16Count = db.get(
      `SELECT COUNT(*) AS count FROM uploaded_documents
       WHERE taxpayer_id = 1 AND assessment_year = ? AND document_type = 'FORM_16'`,
      [assessmentYear]
    )?.count || 0;

    const unreadNotifications = db.get(
      'SELECT COUNT(*) AS count FROM notifications WHERE taxpayer_id = 1 AND is_read = 0'
    )?.count || 0;

    const itrRecommendation = recommendItrForm({
      salaryIncome: income.salary_income,
      housePropertyIncome: income.house_property_income,
      businessIncome: income.business_income,
      capitalGains: income.capital_gains,
      otherIncome: income.other_income,
      housePropertyCount: income.house_property_count,
      isPresumptiveBusiness: Boolean(income.is_presumptive_business),
      residentialStatus: profile?.residential_status || 'Resident (ROR)',
    });

    // Filing progress steps
    const hasProfile = Boolean(profile && profile.pan && profile.account_number);
    const hasForm16 = form16Count > 0;
    const hasIncome = comparison.newRegime.incomeSummary.grossTotalIncome > 0;
    const hasTaxComputed = hasIncome;
    const isSubmitted = latestReturn && latestReturn.status === 'Submitted and Verified';
    const isVerified = latestReturn && latestReturn.verification_status === 'Verified';

    const filingSteps = [
      { key: 'profile', label: 'Profile & Bank Details Verified', completed: hasProfile },
      { key: 'form16', label: 'Form 16 Uploaded / Reviewed', completed: hasForm16 },
      { key: 'income', label: 'Income & Deductions Entered', completed: hasIncome },
      { key: 'tax', label: 'Tax Computed & Regimes Compared', completed: hasTaxComputed },
      { key: 'submit', label: 'ITR Submitted', completed: Boolean(isSubmitted) },
      { key: 'verify', label: 'E-Verification Completed', completed: Boolean(isVerified) },
    ];

    const completedCount = filingSteps.filter((s) => s.completed).length;

    res.json({
      taxpayer: profile,
      assessmentYear,
      financialYear: rules.financialYear,
      supportedYears: getSupportedAssessmentYears(),
      summary: {
        totalAnnualIncome: recommendedResult.incomeSummary.grossTotalIncome,
        totalDeductions: recommendedResult.deductionSummary.totalDeductions,
        taxableIncome: recommendedResult.taxableIncome,
        estimatedTaxLiability: recommendedResult.finalTaxLiability,
        taxAlreadyPaid: recommendedResult.taxesPaid.totalTaxPaid,
        expectedRefund: recommendedResult.refundAmount,
        additionalTaxPayable: recommendedResult.netTaxPayable,
        recommendedRegime: comparison.recommendedRegimeName,
        taxSavings: comparison.taxSavings,
        recommendedItrForm: itrRecommendation.recommendedForm,
        filingStatus: latestReturn ? latestReturn.status : 'Not Filed Yet',
        acknowledgmentNumber: latestReturn?.acknowledgment_number || null,
        refundStatus: latestRefund
          ? `${latestRefund.current_status} (${latestRefund.assessment_year})`
          : 'No Active Refund Claim',
      },
      incomeBreakdown: [
        { name: 'Salary', value: Number(income.salary_income) || 0 },
        { name: 'House Property', value: Math.max(0, Number(income.house_property_income) || 0) },
        { name: 'Business', value: Number(income.business_income) || 0 },
        { name: 'Capital Gains', value: Number(income.capital_gains) || 0 },
        { name: 'Other Sources', value: Number(income.other_income) || 0 },
      ],
      regimeComparisonChart: [
        {
          regime: 'Old Regime',
          taxLiability: comparison.oldRegime.finalTaxLiability,
          deductions: comparison.oldRegime.deductionSummary.totalDeductions,
        },
        {
          regime: 'New Regime',
          taxLiability: comparison.newRegime.finalTaxLiability,
          deductions: comparison.newRegime.deductionSummary.totalDeductions,
        },
      ],
      filingProgress: {
        completedSteps: completedCount,
        totalSteps: filingSteps.length,
        percentage: Math.round((completedCount / filingSteps.length) * 100),
        steps: filingSteps,
      },
      unreadNotifications,
      disclaimer: rules.disclaimer,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
