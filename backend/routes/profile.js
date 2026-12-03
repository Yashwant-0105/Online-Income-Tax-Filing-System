const express = require('express');
const router = express.Router();
const { db } = require('../database/db');

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_REGEX = /^[6-9][0-9]{9}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

function deriveAgeCategory(dobStr) {
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return 'below60';
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  if (age >= 80) return 'superSenior80Plus';
  if (age >= 60) return 'senior60to79';
  return 'below60';
}

// GET /api/profile
router.get('/', (req, res, next) => {
  try {
    const profile = db.get('SELECT * FROM taxpayer_profile WHERE id = 1');
    if (!profile) {
      return res.status(404).json({ error: 'Taxpayer profile not found.' });
    }
    res.json({ profile });
  } catch (err) {
    next(err);
  }
});

// PUT /api/profile
router.put('/', (req, res, next) => {
  try {
    const {
      full_name,
      pan,
      dob,
      residential_status,
      mobile,
      email,
      address,
      bank_name,
      account_number,
      ifsc_code,
      account_type,
    } = req.body;

    const errors = {};
    const cleanName = String(full_name || '').trim();
    const cleanPan = String(pan || '').trim().toUpperCase();
    const cleanEmail = String(email || '').trim();
    const cleanMobile = String(mobile || '').trim();
    const cleanIfsc = String(ifsc_code || '').trim().toUpperCase();
    const cleanAccount = String(account_number || '').trim();
    const cleanBank = String(bank_name || '').trim();

    if (!cleanName || cleanName.length < 2) {
      errors.full_name = 'Taxpayer name must be at least 2 characters.';
    }
    if (!PAN_REGEX.test(cleanPan)) {
      errors.pan = 'PAN must be 10 characters in format AAAAA9999A (e.g., ABCDE1234F).';
    }
    if (!dob || Number.isNaN(new Date(dob).getTime())) {
      errors.dob = 'Please provide a valid Date of Birth.';
    }
    if (!['Resident (ROR)', 'Resident but Not Ordinarily Resident (RNOR)', 'Non-Resident (NRI)'].includes(residential_status)) {
      errors.residential_status = 'Please select a valid residential status.';
    }
    if (!MOBILE_REGEX.test(cleanMobile)) {
      errors.mobile = 'Mobile number must be a valid 10-digit Indian mobile number.';
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!cleanBank) {
      errors.bank_name = 'Bank name is required for refund processing.';
    }
    if (!/^[0-9]{9,18}$/.test(cleanAccount)) {
      errors.account_number = 'Bank account number must be 9 to 18 digits.';
    }
    if (!IFSC_REGEX.test(cleanIfsc)) {
      errors.ifsc_code = 'IFSC code must be 11 characters (e.g., SBIN0001234).';
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({ error: 'Profile validation failed.', fieldErrors: errors });
    }

    const ageCategory = deriveAgeCategory(dob);

    db.run(
      `UPDATE taxpayer_profile
       SET full_name = ?, pan = ?, dob = ?, age_category = ?, residential_status = ?,
           mobile = ?, email = ?, address = ?, bank_name = ?, account_number = ?,
           ifsc_code = ?, account_type = ?, updated_at = datetime('now')
       WHERE id = 1`,
      [
        cleanName,
        cleanPan,
        dob,
        ageCategory,
        residential_status,
        cleanMobile,
        cleanEmail,
        String(address || '').trim(),
        cleanBank,
        cleanAccount,
        cleanIfsc,
        account_type || 'Savings',
      ]
    );

    const updated = db.get('SELECT * FROM taxpayer_profile WHERE id = 1');
    res.json({
      message: 'Profile details updated and saved successfully.',
      profile: updated,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
