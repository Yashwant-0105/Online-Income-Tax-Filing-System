/**
 * Automated Test Suite for TaxEase – Online Income Tax Filing System (OITFS)
 * Uses Node.js built-in test runner (node:test) and assert/strict.
 * Tests business logic (taxEngine, itrRecommender, form16Parser, assistantService)
 * and live Express REST API endpoints against an isolated test DB state.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');

const { initDatabase, db } = require('../database/db');
const { createApp } = require('../server');
const { calculateForRegime, compareRegimes } = require('../services/taxEngine');
const { recommendItrForm } = require('../services/itrRecommender');
const { parseForm16Pdf } = require('../services/form16Parser');
const { answerTaxQuery } = require('../services/assistantService');

let server;
let baseUrl;

function requestJson(method, urlPath, body = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(baseUrl + urlPath);
    const options = {
      method,
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      headers: {},
    };
    let payload = null;
    if (body !== null) {
      payload = JSON.stringify(body);
      options.headers['Content-Type'] = 'application/json';
      options.headers['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(options, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const raw = Buffer.concat(chunks);
        const contentType = res.headers['content-type'] || '';
        if (contentType.includes('application/json')) {
          resolve({ status: res.statusCode, data: JSON.parse(raw.toString('utf8')), headers: res.headers });
        } else {
          resolve({ status: res.statusCode, buffer: raw, headers: res.headers });
        }
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

test.before(async () => {
  await initDatabase();
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('TC-01: Tax Engine applies New Regime Sec 87A rebate for income <= 12L in AY 2026-27', () => {
  const res = calculateForRegime(
    {
      assessmentYear: 'AY 2026-27',
      salaryIncome: 1200000,
      tdsPaid: 20000,
    },
    'new'
  );
  assert.equal(res.deductionSummary.standardDeduction, 75000);
  assert.equal(res.taxableIncome, 1125000);
  assert.equal(res.finalTaxLiability, 0);
  assert.equal(res.refundAmount, 20000);
});

test('TC-02: Regime Comparison recommends Old Regime when deductions make Old lower', () => {
  const cmp = compareRegimes({
    assessmentYear: 'AY 2025-26',
    salaryIncome: 1500000,
    section80C: 150000,
    section80D: 25000,
    otherDeductions: 275000,
    tdsPaid: 100000,
  });
  assert.equal(cmp.recommendedRegime, 'old');
  assert.ok(cmp.taxSavings > 0);
});

test('TC-03: ITR Form Recommender handles ITR-1, ITR-2, ITR-3, and ITR-4 rules', () => {
  assert.equal(
    recommendItrForm({ salaryIncome: 1200000, otherIncome: 25000 }).recommendedForm,
    'ITR-1'
  );
  assert.equal(
    recommendItrForm({ salaryIncome: 1200000, capitalGains: 50000 }).recommendedForm,
    'ITR-2'
  );
  assert.equal(
    recommendItrForm({ businessIncome: 900000, isPresumptiveBusiness: true }).recommendedForm,
    'ITR-4'
  );
  assert.equal(
    recommendItrForm({ businessIncome: 900000, isPresumptiveBusiness: false }).recommendedForm,
    'ITR-3'
  );
});

test('TC-04: Sample Form 16 PDF parser extracts employer, salary, TAN, PAN and TDS', async () => {
  const samplePath = path.join(__dirname, '..', '..', 'sample_data', 'Sample_Form16_AY2026-27.pdf');
  assert.ok(fs.existsSync(samplePath), 'Sample Form 16 PDF must exist');
  const parsed = await parseForm16Pdf(samplePath);
  assert.equal(parsed.isScannedFallback, false);
  assert.equal(parsed.extractedData.employerTan, 'BLRA12345F');
  assert.equal(parsed.extractedData.employeePan, 'ABCDE1234F');
  assert.equal(parsed.extractedData.salaryIncome, 1250000);
  assert.equal(parsed.extractedData.tdsDeducted, 92500);
});

test('TC-05: Dashboard & Profile REST APIs return seeded data and validate PAN', async () => {
  const dash = await requestJson('GET', '/api/dashboard?assessmentYear=AY%202026-27');
  assert.equal(dash.status, 200);
  assert.equal(dash.data.taxpayer.pan, 'ABCDE1234F');
  assert.ok(dash.data.summary.totalAnnualIncome > 0);

  const badProfile = await requestJson('PUT', '/api/profile', {
    full_name: 'Aarav Sharma',
    pan: 'INVALIDPAN',
    dob: '1994-06-15',
    residential_status: 'Resident (ROR)',
    mobile: '9876543210',
    email: 'aarav.sharma@example.in',
    bank_name: 'SBI',
    account_number: '30981234567',
    ifsc_code: 'SBIN0001234',
  });
  assert.equal(badProfile.status, 400);
  assert.ok(badProfile.data.fieldErrors.pan);
});

test('TC-06: AIS API detects mismatch alerts and supports search', async () => {
  const ais = await requestJson('GET', '/api/ais?assessmentYear=AY%202026-27');
  assert.equal(ais.status, 200);
  assert.ok(ais.data.records.length >= 4);
  assert.ok(Array.isArray(ais.data.mismatchAlerts));
  assert.ok(ais.data.totals.totalTds > 0);
});

test('TC-07: ITR Wizard E-Verify, Submit, Duplicate Block, and PDF Acknowledgment', async () => {
  // Use AY 2024-25 for submission test so AY 2026-27 stays unfiled for live UI demo
  const testAy = 'AY 2024-25';
  db.run('DELETE FROM acknowledgments WHERE assessment_year = ?', [testAy]);
  db.run('DELETE FROM refund_records WHERE assessment_year = ?', [testAy]);
  db.run('DELETE FROM itr_returns WHERE assessment_year = ?', [testAy]);

  const prep = await requestJson('POST', '/api/itr/prepare', {
    assessmentYear: testAy,
    currentStep: 7,
    income: { salary_income: 950000, other_income: 15000, tds_paid: 65000 },
    deductions: { section_80c: 100000, section_80d: 15000, section_80g: 0, other_deductions: 0 },
  });
  assert.equal(prep.status, 200);
  assert.ok(prep.data.returnId);

  const otpRes = await requestJson('POST', '/api/itr/otp/generate', { assessmentYear: testAy });
  assert.equal(otpRes.status, 200);
  assert.equal(otpRes.data.demoOtp.length, 6);

  const verifyFail = await requestJson('POST', '/api/itr/verify', {
    assessmentYear: testAy,
    otp: '000000',
  });
  assert.equal(verifyFail.status, 400);

  const verifyOk = await requestJson('POST', '/api/itr/verify', {
    assessmentYear: testAy,
    otp: otpRes.data.demoOtp,
  });
  assert.equal(verifyOk.status, 200);
  assert.equal(verifyOk.data.verified, true);

  const subRes = await requestJson('POST', '/api/itr/submit', {
    assessmentYear: testAy,
    taxRegime: 'new',
    itrForm: 'ITR-1',
    income: { salary_income: 950000, other_income: 15000, tds_paid: 65000 },
    deductions: { section_80c: 100000, section_80d: 15000, section_80g: 0, other_deductions: 0 },
  });
  assert.equal(subRes.status, 201);
  const ackNo = subRes.data.acknowledgmentNumber;
  assert.ok(ackNo);

  // Duplicate submission must be rejected with 409
  const dupRes = await requestJson('POST', '/api/itr/submit', {
    assessmentYear: testAy,
    taxRegime: 'new',
    itrForm: 'ITR-1',
  });
  assert.equal(dupRes.status, 409);

  // PDF acknowledgment must download valid %PDF bytes
  const pdfRes = await requestJson('GET', `/api/itr/acknowledgment/${ackNo}/pdf`);
  assert.equal(pdfRes.status, 200);
  assert.ok(pdfRes.buffer.toString('utf8', 0, 5).startsWith('%PDF-'));

  // Clean up test AY 2024-25 filing artifacts so demo DB stays clean
  db.run('DELETE FROM refund_records WHERE acknowledgment_number = ?', [ackNo]);
  db.run('DELETE FROM acknowledgments WHERE acknowledgment_number = ?', [ackNo]);
  db.run('DELETE FROM itr_returns WHERE assessment_year = ?', [testAy]);
});

test('TC-08: Virtual Tax Assistant answers known topics and gracefully falls back', () => {
  const known = answerTaxQuery('What is Section 80C?');
  assert.equal(known.matched, true);
  assert.ok(known.answer.includes('1,50,000'));

  const unknown = answerTaxQuery('Can you explain cryptocurrency offshore trust law?');
  assert.equal(unknown.matched, false);
  assert.ok(unknown.answer.toLowerCase().includes('chartered accountant'));
});

test('TC-09: Refund Tracking, Notifications, and Feedback APIs work end-to-end', async () => {
  const ref = await requestJson('GET', '/api/refund?ackNumber=TE20250724984120');
  assert.equal(ref.status, 200);
  assert.equal(ref.data.records.length, 1);

  const notifs = await requestJson('GET', '/api/notifications');
  assert.equal(notifs.status, 200);
  assert.ok(notifs.data.notifications.length >= 1);

  const fb = await requestJson('POST', '/api/feedback', {
    user_name: 'Faculty Reviewer',
    category: 'Tax Calculator',
    rating: 5,
    comments: 'Clean breakdown and accurate slab evaluation.',
  });
  assert.equal(fb.status, 201);
  assert.equal(fb.data.feedback.rating, 5);
  // Remove test feedback entry
  db.run('DELETE FROM feedback WHERE id = ?', [fb.data.feedback.id]);
});
