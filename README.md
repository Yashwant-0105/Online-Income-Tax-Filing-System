# TaxEase – Online Income Tax Filing System (OITFS)

A full-stack academic Software Engineering prototype built with **React.js, Tailwind CSS, Node.js, Express.js, and SQLite** (`sql.js`).  
The application opens directly on the taxpayer dashboard with realistic sample data (no login or registration required, per project specification) and implements the core income tax filing workflow end-to-end.

---

## Key Implemented Features

1. **Interactive Dashboard** — Displays taxpayer summary, AY/FY selector, total income, deductions, estimated tax liability, TDS paid, expected refund/payable, ITR & refund status, quick actions, filing progress checklist, and Recharts visualizations.
2. **My Profile** — View and edit personal details, PAN (`AAAAA9999A` validation), DOB, residential status, mobile, email, and bank account details for refunds.
3. **Form 16 PDF Upload & Auto-Fill** — Real PDF upload & text extraction (`pdf-parse`) extracting employer name, TAN, PAN, salary, allowances, exemptions, deductions, and TDS; includes mismatch checks, editable review form, scanned-PDF manual fallback, and a downloadable **Sample Form 16 PDF**.
4. **Form 26AS / AIS Viewing** — Simulated 26AS/AIS records (TDS, TCS, Advance Tax, Self-Assessment Tax, SFT), search & filters, and automatic reconciliation alerts comparing AIS against entered income.
5. **Income & Deductions Entry** — All 5 statutory income heads + Chapter VI-A deductions (`80C`, `80D`, `80G`, other) with validation, plain-language descriptions, and SQLite persistence.
6. **Configurable Tax Calculator** — Backend tax engine driven by `backend/config/taxRules.js` (supporting `AY 2026-27`, `AY 2025-26`, `AY 2024-25`), computing slabs, standard deduction, Sec 87A rebate, surcharge, 4% cess, and TDS/advance tax adjustments.
7. **Old vs New Tax Regime Comparison** — Side-by-side comparison, automatic regime savings recommender, Recharts visual comparison, and live recalculation.
8. **Automatic ITR Form Selection & 8-Step Filing Wizard** — Recommends `ITR-1` to `ITR-4` with eligibility reasoning and guides the user through Personal Info → Income → Deductions → Tax Calculation → Bank Details → Regime & Form → Preview → E-Verify & Submit.
9. **Simulated E-Verification & Duplicate Prevention** — Simulated Aadhaar OTP (with on-screen Demo OTP) and Net Banking EVC, preventing duplicate submissions for the same Assessment Year.
10. **Downloadable PDF Acknowledgment** — Real PDF generation via `pdfkit` clearly labelled as a prototype-generated acknowledgment (not an official ITD ITR-V).
11. **My Filed Returns & Refund Tracking** — Historical & newly filed returns table plus a 5-stage Refund Tracker searchable by Acknowledgment Number.
12. **Notifications, Virtual Tax Assistant & Feedback** — Database-backed alerts with mark-as-read, a rule-based Tax Assistant chatbot, and star-rated Feedback submission.

---

## Project Structure

```
software_engineering_project/
├── backend/
│   ├── config/taxRules.js             # Configurable AY-wise demonstration tax slabs & rules
│   ├── database/db.js                 # SQLite schema (11 tables) & seed data
│   ├── routes/                        # Express REST API endpoints
│   ├── scripts/generateSampleForm16.js
│   ├── services/                      # taxEngine, itrRecommender, form16Parser, pdfGenerator, assistantService
│   ├── tests/api.test.js              # Automated backend & engine test suite
│   ├── server.js                      # Express app entry point
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/client.js              # Axios client & INR formatting helpers
│   │   ├── components/                # Layout (13-item sidebar + topbar), StatusBadge, AlertBox
│   │   ├── context/TaxYearContext.jsx
│   │   ├── pages/                     # All 13 functional pages
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── vite.config.js                 # Proxies /api to http://localhost:5000
│   └── package.json
├── sample_data/
│   └── Sample_Form16_AY2026-27.pdf    # Ready-to-upload sample Form 16 PDF
└── docs/
    ├── SRS_Mapping.md                 # SRS Section 3.2 traceability matrix
    └── Test_Cases_and_Results.md      # Test cases & execution results
```

---

## Prerequisites & Installation

- **Node.js** (v18+ or LTS recommended) and **npm**

Install dependencies for both backend and frontend:

```bash
cd backend
npm install

cd ../frontend
npm install
```

*(On Windows PowerShell if script execution policy blocks `npm`, use `npm.cmd install`.)*

---

## Running the Application Locally

Start the **Backend** (runs on `http://localhost:5000`):

```bash
cd backend
npm start
```

In a second terminal, start the **Frontend** (runs on `http://localhost:5173`):

```bash
cd frontend
npm run dev
```

Open **`http://localhost:5173`** in your browser. It opens directly on the **TaxEase Dashboard** with sample data for demo taxpayer **Aarav Sharma** (`ABCDE1234F`).

---

## Running Automated Tests

```bash
cd backend
npm test
```

---

## REST API Endpoints Summary

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/dashboard` | Dashboard KPIs, progress checklist, charts |
| `GET` / `PUT` | `/api/profile` | View / update taxpayer profile & bank details |
| `POST` | `/api/documents/form16` | Upload & parse Form 16 PDF |
| `POST` | `/api/documents/form16/apply` | Save reviewed/manual Form 16 into income/deductions |
| `GET` | `/api/documents/sample-form16` | Download sample Form 16 PDF |
| `GET` | `/api/ais` | Form 26AS / AIS records, filters & mismatch checks |
| `GET` / `POST` | `/api/income` | Read / save 5 income heads & deductions |
| `GET` | `/api/tax/rules` | View configurable tax rules per AY |
| `POST` | `/api/tax/calculate` | Compute single-regime tax breakdown |
| `POST` | `/api/tax/compare` | Side-by-side Old vs New Regime comparison |
| `POST` | `/api/itr/recommend` | Automatic ITR-1 to ITR-4 recommendation |
| `GET` / `POST` | `/api/itr/draft` & `/prepare` | Load/save 8-step ITR wizard progress |
| `POST` | `/api/itr/otp/generate` & `/verify` | Simulated Aadhaar OTP / Net Banking verification |
| `POST` | `/api/itr/submit` | Submit verified ITR & generate acknowledgment |
| `GET` | `/api/itr/history` | List filed & draft returns |
| `GET` | `/api/itr/acknowledgment/:ackNumber/pdf` | Download generated PDF acknowledgment |
| `GET` / `PATCH` | `/api/refund` & `/:ackNumber/advance` | Search & simulate refund tracking stages |
| `GET` / `PATCH` | `/api/notifications` | View & mark notifications read |
| `POST` | `/api/assistant/query` | Rule-based Virtual Tax Assistant |
| `GET` / `POST` | `/api/feedback` | View & submit user feedback |
