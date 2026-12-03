const express = require('express');
const router = express.Router();
const { db } = require('../database/db');
const { DEFAULT_ASSESSMENT_YEAR, getTaxRulesForAY } = require('../config/taxRules');
const { recommendItrForm } = require('../services/itrRecommender');
const { calculateForRegime, compareRegimes } = require('../services/taxEngine');
const { generateAcknowledgmentPdfBuffer } = require('../services/pdfGenerator');

// In-memory demo OTP store keyed by assessmentYear (prototype simulation)
const demoOtpStore = new Map();

// POST /api/itr/recommend
router.post('/recommend', (req, res, next) => {
  try {
    const recommendation = recommendItrForm(req.body || {});
    res.json(recommendation);
  } catch (err) {
    next(err);
  }
});

// GET /api/itr/draft - fetch current draft or pre-filled data for wizard
router.get('/draft', (req, res, next) => {
  try {
    const assessmentYear = req.query.assessmentYear || DEFAULT_ASSESSMENT_YEAR;
    const rules = getTaxRulesForAY(assessmentYear);
    const profile = db.get('SELECT * FROM taxpayer_profile WHERE id = 1');
    const income = db.get(
      'SELECT * FROM income_details WHERE taxpayer_id = 1 AND assessment_year = ?',
      [assessmentYear]
    );
    const deductions = db.get(
      'SELECT * FROM deductions WHERE taxpayer_id = 1 AND assessment_year = ?',
      [assessmentYear]
    );

    const existingSubmitted = db.get(
      `SELECT * FROM itr_returns
       WHERE taxpayer_id = 1 AND assessment_year = ? AND status = 'Submitted and Verified'
       ORDER BY id DESC LIMIT 1`,
      [assessmentYear]
    );

    const draftReturn = db.get(
      `SELECT * FROM itr_returns
       WHERE taxpayer_id = 1 AND assessment_year = ? AND status != 'Submitted and Verified'
       ORDER BY id DESC LIMIT 1`,
      [assessmentYear]
    );

    res.json({
      assessmentYear,
      financialYear: rules.financialYear,
      profile,
      income,
      deductions,
      draftReturn,
      alreadySubmitted: existingSubmitted || null,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/itr/prepare - save wizard progress & return computed tax + ITR recommendation
router.post('/prepare', (req, res, next) => {
  try {
    const assessmentYear = req.body.assessmentYear || DEFAULT_ASSESSMENT_YEAR;
    const rules = getTaxRulesForAY(assessmentYear);
    const currentStep = Math.min(8, Math.max(1, Number(req.body.currentStep) || 1));

    const profile = req.body.profile || db.get('SELECT * FROM taxpayer_profile WHERE id = 1');
    const income = req.body.income || {};
    const deductions = req.body.deductions || {};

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

    const selectedRegime =
      req.body.taxRegime === 'old' || req.body.taxRegime === 'new'
        ? req.body.taxRegime
        : comparison.recommendedRegime;

    const computed = selectedRegime === 'old' ? comparison.oldRegime : comparison.newRegime;

    const rec = recommendItrForm({
      salaryIncome: income.salary_income,
      housePropertyIncome: income.house_property_income,
      businessIncome: income.business_income,
      capitalGains: income.capital_gains,
      otherIncome: income.other_income,
      housePropertyCount: income.house_property_count,
      isPresumptiveBusiness: income.is_presumptive_business,
      residentialStatus: profile?.residential_status,
    });

    const itrForm = req.body.itrForm || rec.recommendedForm;

    const existingDraft = db.get(
      `SELECT id FROM itr_returns
       WHERE taxpayer_id = 1 AND assessment_year = ? AND status != 'Submitted and Verified'
       ORDER BY id DESC LIMIT 1`,
      [assessmentYear]
    );

    const payloadJson = JSON.stringify({
      profile,
      income,
      deductions,
      bank: req.body.bank || {
        bank_name: profile?.bank_name,
        account_number: profile?.account_number,
        ifsc_code: profile?.ifsc_code,
      },
      itrForm,
      selectedRegime,
    });

    let returnId;
    if (existingDraft) {
      db.run(
        `UPDATE itr_returns
         SET itr_form = ?, tax_regime = ?, gross_total_income = ?, total_deductions = ?,
             taxable_income = ?, total_tax_liability = ?, total_tax_paid = ?,
             net_tax_payable = ?, refund_amount = ?, current_step = ?, payload_json = ?
         WHERE id = ?`,
        [
          itrForm,
          selectedRegime,
          computed.incomeSummary.grossTotalIncome,
          computed.deductionSummary.totalDeductions,
          computed.taxableIncome,
          computed.finalTaxLiability,
          computed.taxesPaid.totalTaxPaid,
          computed.netTaxPayable,
          computed.refundAmount,
          currentStep,
          payloadJson,
          existingDraft.id,
        ]
      );
      returnId = existingDraft.id;
    } else {
      const ins = db.run(
        `INSERT INTO itr_returns (
          taxpayer_id, assessment_year, financial_year, itr_form, tax_regime,
          gross_total_income, total_deductions, taxable_income, total_tax_liability,
          total_tax_paid, net_tax_payable, refund_amount, status, current_step, payload_json
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Prepared', ?, ?)`,
        [
          assessmentYear,
          rules.financialYear,
          itrForm,
          selectedRegime,
          computed.incomeSummary.grossTotalIncome,
          computed.deductionSummary.totalDeductions,
          computed.taxableIncome,
          computed.finalTaxLiability,
          computed.taxesPaid.totalTaxPaid,
          computed.netTaxPayable,
          computed.refundAmount,
          currentStep,
          payloadJson,
        ]
      );
      returnId = ins.lastInsertRowid;
    }

    res.json({
      message: 'Return draft saved.',
      returnId,
      assessmentYear,
      itrRecommendation: rec,
      selectedRegime,
      computed,
      comparison,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/itr/otp/generate - simulated Aadhaar OTP generation
router.post('/otp/generate', (req, res, next) => {
  try {
    const assessmentYear = req.body.assessmentYear || DEFAULT_ASSESSMENT_YEAR;
    const method = req.body.method || 'Aadhaar OTP (Simulated)';
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = Date.now() + 10 * 60 * 1000;

    demoOtpStore.set(assessmentYear, { otp, method, expiresAt, verified: false });

    res.json({
      message: 'Simulated demo OTP generated successfully.',
      isSimulated: true,
      demoOtp: otp,
      method,
      expiresInSeconds: 600,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/itr/verify - verify simulated Aadhaar OTP or Net Banking
router.post('/verify', (req, res, next) => {
  try {
    const assessmentYear = req.body.assessmentYear || DEFAULT_ASSESSMENT_YEAR;
    const method = req.body.method || 'Aadhaar OTP (Simulated)';
    const enteredOtp = String(req.body.otp || '').trim();

    if (method.toLowerCase().includes('net banking')) {
      const bankRef = String(req.body.bankReference || 'NETBANK-DEMO-OK').trim();
      if (!bankRef) {
        return res.status(400).json({ error: 'Please select a bank and confirm Net Banking EVC simulation.' });
      }
      demoOtpStore.set(assessmentYear, {
        otp: 'NETBANK',
        method: 'Net Banking EVC (Simulated)',
        expiresAt: Date.now() + 15 * 60 * 1000,
        verified: true,
      });
      return res.json({
        verified: true,
        verificationMethod: 'Net Banking EVC (Simulated)',
        message: 'Simulated Net Banking e-verification succeeded.',
      });
    }

    const record = demoOtpStore.get(assessmentYear);
    if (!record) {
      return res.status(400).json({ error: 'Please generate a Demo OTP first.' });
    }
    if (Date.now() > record.expiresAt) {
      return res.status(400).json({ error: 'Demo OTP expired. Please generate a new OTP.' });
    }
    if (enteredOtp !== record.otp) {
      return res.status(400).json({ error: 'Invalid OTP entered. Please enter the displayed Demo OTP.' });
    }

    record.verified = true;
    demoOtpStore.set(assessmentYear, record);

    res.json({
      verified: true,
      verificationMethod: 'Aadhaar OTP (Simulated)',
      message: 'Aadhaar OTP (Simulated) verified successfully.',
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/itr/submit - final ITR submission (with duplicate protection)
router.post('/submit', (req, res, next) => {
  try {
    const assessmentYear = req.body.assessmentYear || DEFAULT_ASSESSMENT_YEAR;
    const rules = getTaxRulesForAY(assessmentYear);
    const profile = db.get('SELECT * FROM taxpayer_profile WHERE id = 1');

    if (!profile) {
      return res.status(400).json({ error: 'Taxpayer profile is missing.' });
    }

    // Prevent accidental duplicate submission for same AY
    const existingSubmitted = db.get(
      `SELECT * FROM itr_returns
       WHERE taxpayer_id = 1 AND assessment_year = ? AND status = 'Submitted and Verified'`,
      [assessmentYear]
    );
    if (existingSubmitted) {
      return res.status(409).json({
        error: `An ITR return for ${assessmentYear} has already been submitted and verified (Acknowledgment: ${existingSubmitted.acknowledgment_number}). Duplicate submissions are blocked.`,
        existingReturn: existingSubmitted,
      });
    }

    const otpRecord = demoOtpStore.get(assessmentYear);
    if (!otpRecord || !otpRecord.verified) {
      return res.status(400).json({
        error: 'E-verification must be completed before submitting your return.',
      });
    }

    const income = req.body.income || db.get(
      'SELECT * FROM income_details WHERE taxpayer_id = 1 AND assessment_year = ?',
      [assessmentYear]
    ) || {};
    const deductions = req.body.deductions || db.get(
      'SELECT * FROM deductions WHERE taxpayer_id = 1 AND assessment_year = ?',
      [assessmentYear]
    ) || {};

    const taxRegime = req.body.taxRegime === 'old' ? 'old' : 'new';
    const computed = calculateForRegime(
      {
        assessmentYear,
        ageCategory: profile.age_category,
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
      },
      taxRegime
    );

    const rec = recommendItrForm({
      salaryIncome: income.salary_income,
      housePropertyIncome: income.house_property_income,
      businessIncome: income.business_income,
      capitalGains: income.capital_gains,
      otherIncome: income.other_income,
      housePropertyCount: income.house_property_count,
      isPresumptiveBusiness: income.is_presumptive_business,
      residentialStatus: profile.residential_status,
    });

    const itrForm = req.body.itrForm || rec.recommendedForm;
    const nowIso = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const ackNumber = `TE${Date.now().toString().slice(-10)}${Math.floor(1000 + Math.random() * 9000)}`;

    const draft = db.get(
      `SELECT id FROM itr_returns
       WHERE taxpayer_id = 1 AND assessment_year = ? AND status != 'Submitted and Verified'
       ORDER BY id DESC LIMIT 1`,
      [assessmentYear]
    );

    let returnId;
    if (draft) {
      db.run(
        `UPDATE itr_returns
         SET itr_form = ?, tax_regime = ?, gross_total_income = ?, total_deductions = ?,
             taxable_income = ?, total_tax_liability = ?, total_tax_paid = ?,
             net_tax_payable = ?, refund_amount = ?, status = 'Submitted and Verified',
             current_step = 8, verification_method = ?, verification_status = 'Verified',
             acknowledgment_number = ?, submitted_at = ?
         WHERE id = ?`,
        [
          itrForm,
          taxRegime,
          computed.incomeSummary.grossTotalIncome,
          computed.deductionSummary.totalDeductions,
          computed.taxableIncome,
          computed.finalTaxLiability,
          computed.taxesPaid.totalTaxPaid,
          computed.netTaxPayable,
          computed.refundAmount,
          otpRecord.method,
          ackNumber,
          nowIso,
          draft.id,
        ]
      );
      returnId = draft.id;
    } else {
      const ins = db.run(
        `INSERT INTO itr_returns (
          taxpayer_id, assessment_year, financial_year, itr_form, tax_regime,
          gross_total_income, total_deductions, taxable_income, total_tax_liability,
          total_tax_paid, net_tax_payable, refund_amount, status, current_step,
          verification_method, verification_status, acknowledgment_number, submitted_at
        ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Submitted and Verified', 8, ?, 'Verified', ?, ?)`,
        [
          assessmentYear,
          rules.financialYear,
          itrForm,
          taxRegime,
          computed.incomeSummary.grossTotalIncome,
          computed.deductionSummary.totalDeductions,
          computed.taxableIncome,
          computed.finalTaxLiability,
          computed.taxesPaid.totalTaxPaid,
          computed.netTaxPayable,
          computed.refundAmount,
          otpRecord.method,
          ackNumber,
          nowIso,
        ]
      );
      returnId = ins.lastInsertRowid;
    }

    // Create Acknowledgment record
    db.run(
      `INSERT INTO acknowledgments (
        return_id, taxpayer_id, acknowledgment_number, taxpayer_name, pan,
        assessment_year, itr_form, tax_regime, declared_income, total_deductions,
        taxable_income, total_tax_liability, tax_paid, net_tax_payable, refund_amount,
        verification_status, verification_method, filing_date
      ) VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Submitted and Verified', ?, ?)`,
      [
        returnId,
        ackNumber,
        profile.full_name,
        profile.pan,
        assessmentYear,
        itrForm,
        taxRegime,
        computed.incomeSummary.grossTotalIncome,
        computed.deductionSummary.totalDeductions,
        computed.taxableIncome,
        computed.finalTaxLiability,
        computed.taxesPaid.totalTaxPaid,
        computed.netTaxPayable,
        computed.refundAmount,
        otpRecord.method,
        nowIso,
      ]
    );

    // Create Refund Tracking record if refund > 0 (or track nil/processing status)
    const maskedAcc = `XXXXXXX${String(profile.account_number || '0000').slice(-4)}`;
    db.run(
      `INSERT INTO refund_records (
        taxpayer_id, return_id, acknowledgment_number, assessment_year,
        refund_amount, filing_date, current_status, bank_account_masked
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
      [
        returnId,
        ackNumber,
        assessmentYear,
        computed.refundAmount,
        nowIso,
        computed.refundAmount > 0 ? 'Return Verified' : 'Return Verified',
        maskedAcc,
      ]
    );

    // Create Notification
    db.run(
      `INSERT INTO notifications (taxpayer_id, title, message, category, severity, is_read)
       VALUES (1, ?, ?, 'Filing', 'success', 0)`,
      [
        `ITR Submitted & Verified (${assessmentYear})`,
        `Your ${itrForm} return for ${assessmentYear} was submitted and e-verified via ${otpRecord.method}. Acknowledgment No: ${ackNumber}.`,
      ]
    );

    demoOtpStore.delete(assessmentYear);

    const acknowledgment = db.get(
      'SELECT * FROM acknowledgments WHERE acknowledgment_number = ?',
      [ackNumber]
    );

    res.status(201).json({
      message: `Income Tax Return for ${assessmentYear} submitted and verified successfully!`,
      acknowledgmentNumber: ackNumber,
      acknowledgment,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/itr/history
router.get('/history', (req, res, next) => {
  try {
    const returns = db.all(
      `SELECT r.*, a.filing_date
       FROM itr_returns r
       LEFT JOIN acknowledgments a ON a.return_id = r.id
       WHERE r.taxpayer_id = 1
       ORDER BY r.id DESC`
    );
    res.json({ returns });
  } catch (err) {
    next(err);
  }
});

// GET /api/itr/acknowledgment/:ackNumber/pdf
router.get('/acknowledgment/:ackNumber/pdf', async (req, res, next) => {
  try {
    const { ackNumber } = req.params;
    const ack = db.get(
      'SELECT * FROM acknowledgments WHERE acknowledgment_number = ?',
      [ackNumber]
    );
    if (!ack) {
      return res.status(404).json({ error: 'Acknowledgment record not found.' });
    }
    const pdfBuffer = await generateAcknowledgmentPdfBuffer(ack);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="TaxEase_Acknowledgment_${ackNumber}.pdf"`
    );
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
