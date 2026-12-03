# Test Cases & Execution Results
## TaxEase – Online Income Tax Filing System (OITFS)

Executed using Node.js built-in test runner (`node tests/api.test.js` via `npm.cmd test` in `backend/`).

---

## Automated Test Suite Results

| Test ID | Module / SRS Ref | Description | Expected Result | Observed Result | Status |
|---|---|---|---|---|---|
| **TC-01** | Tax Engine (SRS 3.2.3) | Compute New Regime tax for ₹12,00,000 salary in AY 2026-27 with ₹20,000 TDS | Standard deduction ₹75,000; Taxable income ₹11,25,000; Rebate u/s 87A zeroes tax; Refund ₹20,000 | Exact match (`finalTaxLiability = 0`, `refundAmount = 20000`) | **PASS** |
| **TC-02** | Regime Comparison (SRS 3.2.3) | Compare Old vs New Regime for ₹15,00,000 salary with ₹4,50,000 Chapter VI-A deductions (AY 2025-26) | Recommends `old` regime with positive tax savings | Exact match (`recommendedRegime = 'old'`, `taxSavings > 0`) | **PASS** |
| **TC-03** | ITR Form Recommender (SRS 3.2.4.1) | Evaluate eligibility across salary-only, capital gains, presumptive business, and regular business | Recommends `ITR-1`, `ITR-2`, `ITR-4`, and `ITR-3` respectively | All 4 cases matched | **PASS** |
| **TC-04** | Form 16 PDF Parser (SRS 3.2.2.1) | Parse generated `sample_data/Sample_Form16_AY2026-27.pdf` | Extracts `BLRA12345F`, `ABCDE1234F`, Salary ₹12,50,000, TDS ₹92,500 without fallback | All fields extracted accurately | **PASS** |
| **TC-05** | Dashboard & Profile API (SRS 3.2.1.3) | `GET /api/dashboard` seeded payload & `PUT /api/profile` invalid PAN rejection | Dashboard returns 200 with PAN `ABCDE1234F`; invalid PAN returns 400 with field error | Returned 200 & 400 with `fieldErrors.pan` | **PASS** |
| **TC-06** | Form 26AS / AIS API (SRS 3.2.2.2) | `GET /api/ais` for AY 2026-27 | Returns structured AIS/26AS rows, TDS totals, and mismatch alerts array | Returned 200 with records, totals & alerts | **PASS** |
| **TC-07** | ITR Wizard, OTP E-Verify, Submit & PDF Ack (SRS 3.2.4.1–3.2.4.3) | Prepare draft, generate Demo OTP, reject wrong OTP, verify right OTP, submit return, block duplicate (409), download PDF acknowledgment | Valid `%PDF-` bytes generated; duplicate submission blocked with HTTP 409 | Passed all assertions | **PASS** |
| **TC-08** | Virtual Tax Assistant (SRS 3.2.5.3) | Query known topic ("What is Section 80C?") and unknown out-of-scope topic | Known returns 80C answer (`1,50,000`); unknown advises consulting a Chartered Accountant | Exact match | **PASS** |
| **TC-09** | Refund, Notifications & Feedback APIs (SRS 3.2.4.3, 3.2.5.1, 3.2.5.3) | Query seeded refund `TE20250724984120`, list notifications, submit feedback | Refund found (1 record); notifications >= 1; feedback created (201) | Passed all assertions | **PASS** |

**Summary:** `9 passed, 0 failed` (Total duration: ~728 ms).

---

## Frontend Production Build Verification

- Executed `npm.cmd run build` (`vite build`) in `frontend/`:
  - Transformed 2,071 modules cleanly into `frontend/dist/`.
  - Output bundle verified (`dist/index.html`, CSS, and JS assets generated with exit code 0).
