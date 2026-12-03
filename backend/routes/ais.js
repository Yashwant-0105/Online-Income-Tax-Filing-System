const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { DEFAULT_ASSESSMENT_YEAR, getTaxRulesForAY } = require('../config/taxRules');

// GET /api/ais
router.get('/', (req, res, next) => {
  try {
    const assessmentYear = req.query.assessmentYear || DEFAULT_ASSESSMENT_YEAR;
    getTaxRulesForAY(assessmentYear);
    const recordType = req.query.recordType || 'ALL';
    const search = String(req.query.search || '').trim().toLowerCase();

    let records = db.all(
      'SELECT * FROM ais_records WHERE taxpayer_id = 1 AND assessment_year = ? ORDER BY transaction_date DESC',
      [assessmentYear]
    );

    // Summary totals across all records for the AY
    const totals = {
      totalTds: 0,
      totalTcs: 0,
      totalAdvanceTax: 0,
      totalSelfAssessmentTax: 0,
      totalReportedIncome: 0,
      totalTaxPaid: 0,
    };

    for (const r of records) {
      if (r.record_type === 'TDS') totals.totalTds += Number(r.tax_amount) || 0;
      if (r.record_type === 'TCS') totals.totalTcs += Number(r.tax_amount) || 0;
      if (r.record_type === 'ADVANCE_TAX') totals.totalAdvanceTax += Number(r.tax_amount) || 0;
      if (r.record_type === 'SELF_ASSESSMENT') totals.totalSelfAssessmentTax += Number(r.tax_amount) || 0;
      if (['TDS', 'SFT'].includes(r.record_type)) {
        totals.totalReportedIncome += Number(r.reported_amount) || 0;
      }
    }
    totals.totalTaxPaid =
      totals.totalTds + totals.totalTcs + totals.totalAdvanceTax + totals.totalSelfAssessmentTax;

    // Apply filters
    if (recordType !== 'ALL') {
      records = records.filter((r) => r.record_type === recordType);
    }
    if (search) {
      records = records.filter(
        (r) =>
          r.source_name.toLowerCase().includes(search) ||
          r.category.toLowerCase().includes(search) ||
          r.tan_or_pan.toLowerCase().includes(search)
      );
    }

    // Compare AIS with manually entered income_details
    const income = db.get(
      'SELECT * FROM income_details WHERE taxpayer_id = 1 AND assessment_year = ?',
      [assessmentYear]
    );

    const allAyRecords = db.all(
      'SELECT * FROM ais_records WHERE taxpayer_id = 1 AND assessment_year = ?',
      [assessmentYear]
    );

    const aisSalary = allAyRecords
      .filter((r) => r.record_type === 'TDS' && r.category.toLowerCase().includes('salary'))
      .reduce((acc, r) => acc + Number(r.reported_amount || 0), 0);

    const aisInterestAndOther = allAyRecords
      .filter((r) => !r.category.toLowerCase().includes('salary') && ['TDS', 'SFT'].includes(r.record_type))
      .reduce((acc, r) => acc + Number(r.reported_amount || 0), 0);

    const enteredSalary = Number(income?.salary_income || 0);
    const enteredOther = Number(income?.other_income || 0);
    const enteredTds = Number(income?.tds_paid || 0);

    const comparisons = [
      {
        head: 'Salary Income (Sec 192)',
        aisAmount: aisSalary,
        enteredAmount: enteredSalary,
        difference: enteredSalary - aisSalary,
        matched: Math.abs(enteredSalary - aisSalary) <= 100,
      },
      {
        head: 'Interest & Other Reported Income (AIS/SFT)',
        aisAmount: aisInterestAndOther,
        enteredAmount: enteredOther,
        difference: enteredOther - aisInterestAndOther,
        matched: enteredOther >= aisInterestAndOther,
      },
      {
        head: 'TDS + TCS Tax Credit',
        aisAmount: totals.totalTds + totals.totalTcs,
        enteredAmount: enteredTds,
        difference: enteredTds - (totals.totalTds + totals.totalTcs),
        matched: Math.abs(enteredTds - (totals.totalTds + totals.totalTcs)) <= 500,
      },
    ];

    const mismatchAlerts = [];
    if (Math.abs(enteredSalary - aisSalary) > 100) {
      mismatchAlerts.push(
        `Salary Mismatch: AIS reports ₹${aisSalary.toLocaleString('en-IN')}, whereas you entered ₹${enteredSalary.toLocaleString('en-IN')}.`
      );
    }
    if (enteredOther < aisInterestAndOther) {
      mismatchAlerts.push(
        `Under-reported Other Income: AIS/SFT shows ₹${aisInterestAndOther.toLocaleString('en-IN')} in bank/FD interest, while your declared Other Income is ₹${enteredOther.toLocaleString('en-IN')}.`
      );
    }
    if (Math.abs(enteredTds - totals.totalTds) > 500) {
      mismatchAlerts.push(
        `TDS Credit Difference: AIS/26AS records show ₹${totals.totalTds.toLocaleString('en-IN')} TDS, while your entered TDS is ₹${enteredTds.toLocaleString('en-IN')}.`
      );
    }

    res.json({
      assessmentYear,
      isSimulatedData: true,
      simulationNote:
        'Sample Form 26AS / AIS statement generated for prototype demonstration (no live ITD API integration).',
      totals,
      records,
      comparisons,
      mismatchAlerts,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
