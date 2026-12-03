/**
 * SQLite Database Initialization, Schema & Seed Data
 * -------------------------------------------------
 * Uses sql.js (SQLite compiled to WebAssembly) persisted to backend/database/taxease.db
 * so all 11 required tables, foreign keys, and records persist across restarts
 * without native C++ build tool dependencies.
 */

const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

const DB_FILE = path.join(__dirname, 'taxease.db');

let SQL = null;
let dbInstance = null;

function persistDatabase() {
  if (!dbInstance) return;
  const data = dbInstance.export();
  fs.writeFileSync(DB_FILE, Buffer.from(data));
}

function mapRows(stmt) {
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

const db = {
  all(sql, params = []) {
    const stmt = dbInstance.prepare(sql);
    stmt.bind(params);
    return mapRows(stmt);
  },

  get(sql, params = []) {
    const rows = this.all(sql, params);
    return rows.length > 0 ? rows[0] : null;
  },

  run(sql, params = [], { skipPersist = false } = {}) {
    dbInstance.run(sql, params);
    const changes = dbInstance.getRowsModified();
    const lastIdRow = this.get('SELECT last_insert_rowid() AS id');
    if (!skipPersist) {
      persistDatabase();
    }
    return {
      changes,
      lastInsertRowid: lastIdRow ? lastIdRow.id : null,
    };
  },

  exec(sql, { skipPersist = false } = {}) {
    dbInstance.exec(sql);
    if (!skipPersist) {
      persistDatabase();
    }
  },
};

function createSchema() {
  db.exec(
    `
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS taxpayer_profile (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      pan TEXT NOT NULL UNIQUE,
      dob TEXT NOT NULL,
      age_category TEXT NOT NULL DEFAULT 'below60',
      residential_status TEXT NOT NULL DEFAULT 'Resident (ROR)',
      mobile TEXT NOT NULL,
      email TEXT NOT NULL,
      address TEXT DEFAULT '',
      bank_name TEXT NOT NULL,
      account_number TEXT NOT NULL,
      ifsc_code TEXT NOT NULL,
      account_type TEXT DEFAULT 'Savings',
      updated_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS income_details (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      taxpayer_id INTEGER NOT NULL DEFAULT 1,
      assessment_year TEXT NOT NULL,
      financial_year TEXT NOT NULL,
      salary_income REAL NOT NULL DEFAULT 0,
      house_property_income REAL NOT NULL DEFAULT 0,
      business_income REAL NOT NULL DEFAULT 0,
      capital_gains REAL NOT NULL DEFAULT 0,
      other_income REAL NOT NULL DEFAULT 0,
      tds_paid REAL NOT NULL DEFAULT 0,
      advance_tax_paid REAL NOT NULL DEFAULT 0,
      self_assessment_tax_paid REAL NOT NULL DEFAULT 0,
      house_property_count INTEGER NOT NULL DEFAULT 1,
      is_presumptive_business INTEGER NOT NULL DEFAULT 0,
      employer_name TEXT DEFAULT '',
      employer_tan TEXT DEFAULT '',
      updated_at TEXT DEFAULT (datetime('now')),
      UNIQUE(taxpayer_id, assessment_year),
      FOREIGN KEY (taxpayer_id) REFERENCES taxpayer_profile(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS deductions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      taxpayer_id INTEGER NOT NULL DEFAULT 1,
      assessment_year TEXT NOT NULL,
      section_80c REAL NOT NULL DEFAULT 0,
      section_80d REAL NOT NULL DEFAULT 0,
      section_80g REAL NOT NULL DEFAULT 0,
      other_deductions REAL NOT NULL DEFAULT 0,
      updated_at TEXT DEFAULT (datetime('now')),
      UNIQUE(taxpayer_id, assessment_year),
      FOREIGN KEY (taxpayer_id) REFERENCES taxpayer_profile(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS uploaded_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      taxpayer_id INTEGER NOT NULL DEFAULT 1,
      document_type TEXT NOT NULL DEFAULT 'FORM_16',
      original_filename TEXT NOT NULL,
      stored_filename TEXT NOT NULL,
      file_size INTEGER NOT NULL,
      assessment_year TEXT NOT NULL,
      employer_name TEXT DEFAULT '',
      employer_tan TEXT DEFAULT '',
      employee_pan TEXT DEFAULT '',
      extracted_salary REAL DEFAULT 0,
      extracted_allowances REAL DEFAULT 0,
      extracted_exemptions REAL DEFAULT 0,
      extracted_deductions REAL DEFAULT 0,
      extracted_tds REAL DEFAULT 0,
      is_scanned_fallback INTEGER DEFAULT 0,
      applied_to_income INTEGER DEFAULT 0,
      raw_json TEXT DEFAULT '{}',
      uploaded_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (taxpayer_id) REFERENCES taxpayer_profile(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ais_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      taxpayer_id INTEGER NOT NULL DEFAULT 1,
      assessment_year TEXT NOT NULL,
      record_type TEXT NOT NULL,
      category TEXT NOT NULL,
      source_name TEXT NOT NULL,
      tan_or_pan TEXT NOT NULL,
      reported_amount REAL NOT NULL DEFAULT 0,
      tax_amount REAL NOT NULL DEFAULT 0,
      transaction_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Reported',
      FOREIGN KEY (taxpayer_id) REFERENCES taxpayer_profile(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tax_calculations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      taxpayer_id INTEGER NOT NULL DEFAULT 1,
      assessment_year TEXT NOT NULL,
      selected_regime TEXT NOT NULL,
      gross_total_income REAL NOT NULL,
      total_deductions REAL NOT NULL,
      taxable_income REAL NOT NULL,
      old_regime_tax REAL NOT NULL,
      new_regime_tax REAL NOT NULL,
      recommended_regime TEXT NOT NULL,
      net_payable_or_refund REAL NOT NULL,
      breakdown_json TEXT NOT NULL,
      calculated_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (taxpayer_id) REFERENCES taxpayer_profile(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS itr_returns (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      taxpayer_id INTEGER NOT NULL DEFAULT 1,
      assessment_year TEXT NOT NULL,
      financial_year TEXT NOT NULL,
      itr_form TEXT NOT NULL,
      tax_regime TEXT NOT NULL,
      gross_total_income REAL NOT NULL DEFAULT 0,
      total_deductions REAL NOT NULL DEFAULT 0,
      taxable_income REAL NOT NULL DEFAULT 0,
      total_tax_liability REAL NOT NULL DEFAULT 0,
      total_tax_paid REAL NOT NULL DEFAULT 0,
      net_tax_payable REAL NOT NULL DEFAULT 0,
      refund_amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Draft',
      current_step INTEGER NOT NULL DEFAULT 1,
      verification_method TEXT DEFAULT '',
      verification_status TEXT DEFAULT 'Pending',
      acknowledgment_number TEXT DEFAULT '',
      payload_json TEXT DEFAULT '{}',
      created_at TEXT DEFAULT (datetime('now')),
      submitted_at TEXT DEFAULT '',
      FOREIGN KEY (taxpayer_id) REFERENCES taxpayer_profile(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS acknowledgments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      return_id INTEGER NOT NULL,
      taxpayer_id INTEGER NOT NULL DEFAULT 1,
      acknowledgment_number TEXT NOT NULL UNIQUE,
      taxpayer_name TEXT NOT NULL,
      pan TEXT NOT NULL,
      assessment_year TEXT NOT NULL,
      itr_form TEXT NOT NULL,
      tax_regime TEXT NOT NULL,
      declared_income REAL NOT NULL,
      total_deductions REAL NOT NULL,
      taxable_income REAL NOT NULL,
      total_tax_liability REAL NOT NULL,
      tax_paid REAL NOT NULL,
      net_tax_payable REAL NOT NULL,
      refund_amount REAL NOT NULL,
      verification_status TEXT NOT NULL,
      verification_method TEXT NOT NULL,
      filing_date TEXT NOT NULL,
      FOREIGN KEY (return_id) REFERENCES itr_returns(id) ON DELETE CASCADE,
      FOREIGN KEY (taxpayer_id) REFERENCES taxpayer_profile(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS refund_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      taxpayer_id INTEGER NOT NULL DEFAULT 1,
      return_id INTEGER,
      acknowledgment_number TEXT NOT NULL UNIQUE,
      assessment_year TEXT NOT NULL,
      refund_amount REAL NOT NULL DEFAULT 0,
      filing_date TEXT NOT NULL,
      current_status TEXT NOT NULL,
      bank_account_masked TEXT NOT NULL,
      last_updated TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (taxpayer_id) REFERENCES taxpayer_profile(id) ON DELETE CASCADE,
      FOREIGN KEY (return_id) REFERENCES itr_returns(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      taxpayer_id INTEGER NOT NULL DEFAULT 1,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      severity TEXT NOT NULL DEFAULT 'info',
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (taxpayer_id) REFERENCES taxpayer_profile(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      taxpayer_id INTEGER NOT NULL DEFAULT 1,
      user_name TEXT NOT NULL,
      category TEXT NOT NULL,
      rating INTEGER NOT NULL,
      comments TEXT NOT NULL,
      submitted_at TEXT DEFAULT (datetime('now')),
      FOREIGN KEY (taxpayer_id) REFERENCES taxpayer_profile(id) ON DELETE CASCADE
    );
    `,
    { skipPersist: true }
  );
}

function seedSampleData() {
  const existingProfile = db.get('SELECT id FROM taxpayer_profile LIMIT 1');
  if (existingProfile) return;

  // 1. Taxpayer Profile (Demo User)
  db.run(
    `INSERT INTO taxpayer_profile (
      full_name, pan, dob, age_category, residential_status,
      mobile, email, address, bank_name, account_number, ifsc_code, account_type
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'Aarav Sharma',
      'ABCDE1234F',
      '1994-06-15',
      'below60',
      'Resident (ROR)',
      '9876543210',
      'aarav.sharma@example.in',
      '42, Salt Lake Sector V, Kolkata, West Bengal - 700091',
      'State Bank of India',
      '30981234567',
      'SBIN0001234',
      'Savings',
    ],
    { skipPersist: true }
  );

  // 2. Sample Income Details for AY 2026-27 (current working AY) & AY 2025-26 (past filed)
  db.run(
    `INSERT INTO income_details (
      taxpayer_id, assessment_year, financial_year,
      salary_income, house_property_income, business_income, capital_gains, other_income,
      tds_paid, advance_tax_paid, self_assessment_tax_paid,
      house_property_count, is_presumptive_business, employer_name, employer_tan
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      1,
      'AY 2026-27',
      'FY 2025-26',
      1250000,
      0,
      0,
      0,
      38500,
      92500,
      0,
      0,
      1,
      0,
      'Apex Tech Solutions Pvt. Ltd.',
      'BLRA12345F',
    ],
    { skipPersist: true }
  );

  db.run(
    `INSERT INTO income_details (
      taxpayer_id, assessment_year, financial_year,
      salary_income, house_property_income, business_income, capital_gains, other_income,
      tds_paid, advance_tax_paid, self_assessment_tax_paid,
      house_property_count, is_presumptive_business, employer_name, employer_tan
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      1,
      'AY 2025-26',
      'FY 2024-25',
      1100000,
      0,
      0,
      0,
      24000,
      74000,
      0,
      0,
      1,
      0,
      'Apex Tech Solutions Pvt. Ltd.',
      'BLRA12345F',
    ],
    { skipPersist: true }
  );

  // 3. Sample Deductions
  db.run(
    `INSERT INTO deductions (
      taxpayer_id, assessment_year, section_80c, section_80d, section_80g, other_deductions
    ) VALUES (?, ?, ?, ?, ?, ?)`,
    [1, 'AY 2026-27', 150000, 25000, 10000, 15000],
    { skipPersist: true }
  );

  db.run(
    `INSERT INTO deductions (
      taxpayer_id, assessment_year, section_80c, section_80d, section_80g, other_deductions
    ) VALUES (?, ?, ?, ?, ?, ?)`,
    [1, 'AY 2025-26', 150000, 22000, 0, 10000],
    { skipPersist: true }
  );

  // 4. Sample Form 26AS / AIS Records for AY 2026-27 & AY 2025-26
  const aisSeed = [
    ['AY 2026-27', 'TDS', 'Salary (Sec 192)', 'Apex Tech Solutions Pvt. Ltd.', 'BLRA12345F', 1250000, 92500, '2026-03-31', 'Verified'],
    ['AY 2026-27', 'TDS', 'Savings & FD Interest (Sec 194A)', 'State Bank of India', 'MUMS09876B', 38500, 3850, '2026-03-28', 'Reported'],
    ['AY 2026-27', 'SFT', 'Fixed Deposit Interest Reported', 'HDFC Bank Ltd.', 'MUMH04321D', 12500, 0, '2026-02-18', 'Reported'],
    ['AY 2026-27', 'TCS', 'Foreign Travel Package (Sec 206C)', 'BlueSky Travels Pvt. Ltd.', 'DELB11223E', 140000, 7000, '2025-11-12', 'Reported'],
    ['AY 2026-27', 'ADVANCE_TAX', 'Advance Tax Challan (ITNS 280)', 'Self Deposited - SBI', 'ABCDE1234F', 0, 5000, '2025-12-15', 'Paid'],
    ['AY 2026-27', 'SELF_ASSESSMENT', 'Self-Assessment Tax (Demo)', 'Self Deposited - SBI', 'ABCDE1234F', 0, 0, '2026-03-30', 'N/A'],
    ['AY 2025-26', 'TDS', 'Salary (Sec 192)', 'Apex Tech Solutions Pvt. Ltd.', 'BLRA12345F', 1100000, 74000, '2025-03-31', 'Verified'],
    ['AY 2025-26', 'TDS', 'Bank Interest (Sec 194A)', 'State Bank of India', 'MUMS09876B', 24000, 2400, '2025-03-20', 'Verified'],
  ];

  for (const row of aisSeed) {
    db.run(
      `INSERT INTO ais_records (
        taxpayer_id, assessment_year, record_type, category, source_name,
        tan_or_pan, reported_amount, tax_amount, transaction_date, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [1, ...row],
      { skipPersist: true }
    );
  }

  // 5. Historical Filed Return for AY 2025-26 (so My Filed Returns & Refund Tracking work immediately)
  const pastAck = 'TE20250724984120';
  const pastReturnRes = db.run(
    `INSERT INTO itr_returns (
      taxpayer_id, assessment_year, financial_year, itr_form, tax_regime,
      gross_total_income, total_deductions, taxable_income, total_tax_liability,
      total_tax_paid, net_tax_payable, refund_amount, status, current_step,
      verification_method, verification_status, acknowledgment_number, payload_json, submitted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      1,
      'AY 2025-26',
      'FY 2024-25',
      'ITR-1',
      'new',
      1124000,
      75000,
      1049000,
      59696,
      74000,
      0,
      14304,
      'Submitted and Verified',
      8,
      'Aadhaar OTP (Simulated)',
      'Verified',
      pastAck,
      JSON.stringify({ note: 'Pre-seeded historical return for AY 2025-26' }),
      '2025-07-24 14:32:10',
    ],
    { skipPersist: true }
  );

  db.run(
    `INSERT INTO acknowledgments (
      return_id, taxpayer_id, acknowledgment_number, taxpayer_name, pan,
      assessment_year, itr_form, tax_regime, declared_income, total_deductions,
      taxable_income, total_tax_liability, tax_paid, net_tax_payable, refund_amount,
      verification_status, verification_method, filing_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      pastReturnRes.lastInsertRowid,
      1,
      pastAck,
      'Aarav Sharma',
      'ABCDE1234F',
      'AY 2025-26',
      'ITR-1',
      'new',
      1124000,
      75000,
      1049000,
      59696,
      74000,
      0,
      14304,
      'Submitted and Verified',
      'Aadhaar OTP (Simulated)',
      '2025-07-24 14:32:10',
    ],
    { skipPersist: true }
  );

  // 6. Seeded Refund Record for AY 2025-26
  db.run(
    `INSERT INTO refund_records (
      taxpayer_id, return_id, acknowledgment_number, assessment_year,
      refund_amount, filing_date, current_status, bank_account_masked
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      1,
      pastReturnRes.lastInsertRowid,
      pastAck,
      'AY 2025-26',
      14304,
      '2025-07-24 14:32:10',
      'Refund Credited',
      'XXXXXXX4567',
    ],
    { skipPersist: true }
  );

  // 7. Seeded Notifications
  const notificationsSeed = [
    [
      'Upcoming ITR Filing Deadline (AY 2026-27)',
      'The due date for filing your individual income tax return for AY 2026-27 (FY 2025-26) is July 31, 2026. Complete your filing early to avoid late fees.',
      'Deadline',
      'warning',
      0,
    ],
    [
      'AIS Mismatch Check Recommended',
      'Your AIS shows ₹12,500 Fixed Deposit interest from HDFC Bank Ltd. Verify whether it is included under "Income from Other Sources".',
      'AIS Alert',
      'info',
      0,
    ],
    [
      'Refund Credited for AY 2025-26',
      `Your refund of ₹14,304 for Acknowledgment ${pastAck} has been credited to SBI account XXXXXXX4567.`,
      'Refund',
      'success',
      0,
    ],
    [
      'Pending Filing Steps for AY 2026-27',
      'You have income details saved for AY 2026-27, but your ITR return has not been submitted or e-verified yet.',
      'Filing Progress',
      'info',
      0,
    ],
  ];

  for (const n of notificationsSeed) {
    db.run(
      `INSERT INTO notifications (taxpayer_id, title, message, category, severity, is_read)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [1, ...n],
      { skipPersist: true }
    );
  }

  // 8. Seeded Feedback Sample
  db.run(
    `INSERT INTO feedback (taxpayer_id, user_name, category, rating, comments)
     VALUES (?, ?, ?, ?, ?)`,
    [
      1,
      'Aarav Sharma',
      'Regime Comparison',
      5,
      'The side-by-side Old vs New Tax Regime comparison and plain-language explanations make tax filing easy to understand.',
    ],
    { skipPersist: true }
  );

  persistDatabase();
}

async function initDatabase() {
  if (dbInstance) return db;
  SQL = await initSqlJs();

  if (fs.existsSync(DB_FILE)) {
    const fileBuffer = fs.readFileSync(DB_FILE);
    dbInstance = new SQL.Database(fileBuffer);
  } else {
    dbInstance = new SQL.Database();
  }

  createSchema();
  seedSampleData();
  return db;
}

module.exports = {
  initDatabase,
  db,
  DB_FILE,
};
