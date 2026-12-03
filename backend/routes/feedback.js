const express = require('express');
const router = express.Router();
const { db } = require('../database/db');

// GET /api/feedback
router.get('/', (req, res, next) => {
  try {
    const items = db.all('SELECT * FROM feedback WHERE taxpayer_id = 1 ORDER BY id DESC');
    res.json({ feedback: items });
  } catch (err) {
    next(err);
  }
});

// POST /api/feedback
router.post('/', (req, res, next) => {
  try {
    const userName = String(req.body.user_name || '').trim();
    const category = String(req.body.category || '').trim();
    const rating = Number(req.body.rating);
    const comments = String(req.body.comments || '').trim();

    const fieldErrors = {};
    if (!userName || userName.length < 2) fieldErrors.user_name = 'Please enter your name.';
    if (!category) fieldErrors.category = 'Please select a feedback category.';
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      fieldErrors.rating = 'Rating must be between 1 and 5.';
    }
    if (!comments || comments.length < 5) {
      fieldErrors.comments = 'Please enter comments (at least 5 characters).';
    }

    if (Object.keys(fieldErrors).length > 0) {
      return res.status(400).json({ error: 'Feedback validation failed.', fieldErrors });
    }

    const resInsert = db.run(
      `INSERT INTO feedback (taxpayer_id, user_name, category, rating, comments)
       VALUES (1, ?, ?, ?, ?)`,
      [userName, category, rating, comments]
    );

    const created = db.get('SELECT * FROM feedback WHERE id = ?', [resInsert.lastInsertRowid]);
    res.status(201).json({
      message: 'Thank you! Your feedback has been recorded.',
      feedback: created,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
