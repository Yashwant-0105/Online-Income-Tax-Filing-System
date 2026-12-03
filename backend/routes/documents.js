const express = require('express');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const router = express.Router();
const { db } = require('../database/db');
const { parseForm16Pdf } = require('../services/form16Parser');
const { generateSampleForm16PdfBuffer } = require('../services/pdfGenerator');
const { DEFAULT_ASSESSMENT_YEAR, getTaxRulesForAY } = require('../config/taxRules');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const safeName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
  fileFilter: (req, file, cb) => {
    const isPdfMime = file.mimetype === 'application/pdf' || file.mimetype === 'application/x-pdf';
    const isPdfExt = path.extname(file.originalname).toLowerCase() === '.pdf';
    if (!isPdfMime && !isPdfExt) {
      return cb(new Error('Only PDF files (.pdf) are allowed for Form 16 upload.'));
    }
    cb(null, true);
  },
});

// GET /api/documents - list uploaded Form 16 documents
router.get('/', (req, res, next) => {
  try {
    const docs = db.all(
      'SELECT * FROM uploaded_documents WHERE taxpayer_id = 1 ORDER BY id DESC'
    );
    res.json({ documents: docs });
  } catch (err) {
    next(err);
  }
});

// GET /api/documents/sample-form16 - download generated sample Form 16 PDF for demonstration
router.get('/sample-form16', async (req, res, next) => {
  try {
    const profile = db.get('SELECT * FROM taxpayer_profile WHERE id = 1');
    const pdfBuffer = await generateSampleForm16PdfBuffer({
      employeeName: profile?.full_name || 'Aarav Sharma',
      employeePan: profile?.pan || 'ABCDE1234F',
      assessmentYear: '2026-27',
    });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="Sample_Form16_AY2026-27.pdf"');
    res.send(pdfBuffer);
  } catch (err) {
    next(err);
  }
});

// POST /api/documents/form16 - upload and extract Form 16 PDF
router.post('/form16', (req, res, next) => {
  upload.single('form16')(req, res, async (uploadErr) => {
    if (uploadErr) {
      if (uploadErr.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'File size exceeds the 5 MB limit.' });
      }
      return res.status(400).json({ error: uploadErr.message || 'Invalid file upload.' });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'Please select a Form 16 PDF file to upload.' });
    }

    try {
      const parseResult = await parseForm16Pdf(req.file.path);
      const ext = parseResult.extractedData;
      const profile = db.get('SELECT * FROM taxpayer_profile WHERE id = 1');

      // Validate PAN/TAN mismatches against profile and AIS
      const mismatches = [];
      if (ext.employeePan && profile?.pan && ext.employeePan !== profile.pan) {
        mismatches.push(
          `Employee PAN in Form 16 (${ext.employeePan}) does not match your profile PAN (${profile.pan}).`
        );
      }

      const ay = ext.assessmentYear || req.body.assessmentYear || DEFAULT_ASSESSMENT_YEAR;
      const aisSalary = db.get(
        `SELECT * FROM ais_records
         WHERE taxpayer_id = 1 AND assessment_year = ? AND category LIKE '%Salary%'
         LIMIT 1`,
        [ay]
      );
      if (aisSalary) {
        if (ext.employerTan && aisSalary.tan_or_pan && ext.employerTan !== aisSalary.tan_or_pan) {
          mismatches.push(
            `Employer TAN (${ext.employerTan}) differs from AIS Salary record TAN (${aisSalary.tan_or_pan}).`
          );
        }
        if (ext.tdsDeducted > 0 && Math.abs(ext.tdsDeducted - aisSalary.tax_amount) > 100) {
          mismatches.push(
            `TDS in Form 16 (₹${ext.tdsDeducted.toLocaleString('en-IN')}) differs from AIS TDS (₹${aisSalary.tax_amount.toLocaleString('en-IN')}).`
          );
        }
      }

      const insertRes = db.run(
        `INSERT INTO uploaded_documents (
          taxpayer_id, document_type, original_filename, stored_filename, file_size,
          assessment_year, employer_name, employer_tan, employee_pan,
          extracted_salary, extracted_allowances, extracted_exemptions,
          extracted_deductions, extracted_tds, is_scanned_fallback, raw_json
        ) VALUES (?, 'FORM_16', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          1,
          req.file.originalname,
          req.file.filename,
          req.file.size,
          ay,
          ext.employerName,
          ext.employerTan,
          ext.employeePan,
          ext.salaryIncome,
          ext.allowances,
          ext.exemptions,
          ext.totalDeductions,
          ext.tdsDeducted,
          parseResult.isScannedFallback ? 1 : 0,
          JSON.stringify(ext),
        ]
      );

      res.status(201).json({
        documentId: insertRes.lastInsertRowid,
        filename: req.file.originalname,
        fileSize: req.file.size,
        isScannedFallback: parseResult.isScannedFallback,
        message: parseResult.message,
        extractedData: ext,
        mismatches,
        extractedTextPreview: parseResult.extractedTextPreview,
      });
    } catch (err) {
      // Remove invalid/corrupt PDF file if parsing failed completely
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({
        error: 'Unable to read PDF structure. The file may be corrupted or encrypted.',
        details: err.message,
      });
    }
  });
});

// POST /api/documents/form16/save-manual - save reviewed/edited or manual fallback Form 16 data & auto-fill income
router.post('/form16/apply', (req, res, next) => {
  try {
    const {
      documentId,
      assessmentYear = DEFAULT_ASSESSMENT_YEAR,
      employerName = '',
      employerTan = '',
      salaryIncome = 0,
      allowances = 0,
      exemptions = 0,
      deductions80C = 0,
      deductions80D = 0,
      totalDeductions = 0,
      tdsDeducted = 0,
    } = req.body;

    const rules = getTaxRulesForAY(assessmentYear);

    const netSalary = Math.max(0, Math.round(Number(salaryIncome) || 0) - Math.round(Number(exemptions) || 0));
    const tds = Math.max(0, Math.round(Number(tdsDeducted) || 0));
    const s80C = Math.max(0, Math.round(Number(deductions80C) || 0));
    const s80D = Math.max(0, Math.round(Number(deductions80D) || 0));
    const totalDed = Math.max(0, Math.round(Number(totalDeductions) || 0));

    if (netSalary <= 0 && tds <= 0) {
      return res.status(400).json({ error: 'Please enter a valid Salary Income or TDS amount.' });
    }

    // Update or create uploaded_documents entry if manual fallback without prior documentId
    if (documentId) {
      db.run(
        `UPDATE uploaded_documents
         SET assessment_year = ?, employer_name = ?, employer_tan = ?,
             extracted_salary = ?, extracted_allowances = ?, extracted_exemptions = ?,
             extracted_deductions = ?, extracted_tds = ?, applied_to_income = 1
         WHERE id = ? AND taxpayer_id = 1`,
        [
          assessmentYear,
          employerName.trim(),
          employerTan.trim().toUpperCase(),
          netSalary,
          Math.round(Number(allowances) || 0),
          Math.round(Number(exemptions) || 0),
          totalDed || s80C + s80D,
          tds,
          documentId,
        ]
      );
    } else {
      db.run(
        `INSERT INTO uploaded_documents (
          taxpayer_id, document_type, original_filename, stored_filename, file_size,
          assessment_year, employer_name, employer_tan,
          extracted_salary, extracted_allowances, extracted_exemptions,
          extracted_deductions, extracted_tds, is_scanned_fallback, applied_to_income
        ) VALUES (1, 'FORM_16_MANUAL', 'Manual_Form16_Entry.pdf', 'manual', 0, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)`,
        [
          assessmentYear,
          employerName.trim(),
          employerTan.trim().toUpperCase(),
          netSalary,
          Math.round(Number(allowances) || 0),
          Math.round(Number(exemptions) || 0),
          totalDed || s80C + s80D,
          tds,
        ]
      );
    }

    // Auto-fill income_details
    const existingIncome = db.get(
      'SELECT * FROM income_details WHERE taxpayer_id = 1 AND assessment_year = ?',
      [assessmentYear]
    );

    if (existingIncome) {
      db.run(
        `UPDATE income_details
         SET salary_income = ?, tds_paid = ?, employer_name = ?, employer_tan = ?, updated_at = datetime('now')
         WHERE id = ?`,
        [netSalary, tds, employerName.trim(), employerTan.trim().toUpperCase(), existingIncome.id]
      );
    } else {
      db.run(
        `INSERT INTO income_details (
          taxpayer_id, assessment_year, financial_year, salary_income, tds_paid, employer_name, employer_tan
        ) VALUES (1, ?, ?, ?, ?, ?, ?)`,
        [assessmentYear, rules.financialYear, netSalary, tds, employerName.trim(), employerTan.trim().toUpperCase()]
      );
    }

    // Auto-fill deductions if extracted
    const existingDed = db.get(
      'SELECT * FROM deductions WHERE taxpayer_id = 1 AND assessment_year = ?',
      [assessmentYear]
    );

    const effective80C = s80C > 0 ? s80C : existingDed?.section_80c || 0;
    const effective80D = s80D > 0 ? s80D : existingDed?.section_80d || 0;
    const extraOther = Math.max(0, totalDed - (effective80C + effective80D));

    if (existingDed) {
      db.run(
        `UPDATE deductions
         SET section_80c = ?, section_80d = ?, other_deductions = ?, updated_at = datetime('now')
         WHERE id = ?`,
        [effective80C, effective80D, extraOther > 0 ? extraOther : existingDed.other_deductions, existingDed.id]
      );
    } else {
      db.run(
        `INSERT INTO deductions (taxpayer_id, assessment_year, section_80c, section_80d, section_80g, other_deductions)
         VALUES (1, ?, ?, ?, 0, ?)`,
        [assessmentYear, effective80C, effective80D, extraOther]
      );
    }

    res.json({
      message: `Form 16 values saved and auto-filled into your ${assessmentYear} Income & Deductions!`,
      applied: {
        assessmentYear,
        salaryIncome: netSalary,
        tdsPaid: tds,
        section80C: effective80C,
        section80D: effective80D,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
