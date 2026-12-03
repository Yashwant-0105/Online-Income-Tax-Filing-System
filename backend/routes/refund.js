const express = require('express');
const router = express.Router();
const { db } = require('../database/db');

const REFUND_STAGES = [
  'Return Submitted',
  'Return Verified',
  'Under Processing',
  'Refund Approved',
  'Refund Credited',
];

// GET /api/refund
router.get('/', (req, res, next) => {
  try {
    const ackQuery = String(req.query.ackNumber || '').trim();
    let records;
    if (ackQuery) {
      records = db.all(
        `SELECT * FROM refund_records
         WHERE taxpayer_id = 1 AND acknowledgment_number LIKE ?
         ORDER BY id DESC`,
        [`%${ackQuery}%`]
      );
    } else {
      records = db.all(
        'SELECT * FROM refund_records WHERE taxpayer_id = 1 ORDER BY id DESC'
      );
    }

    res.json({
      stages: REFUND_STAGES,
      records,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/refund/:ackNumber/advance - demo helper to simulate refund progression
router.patch('/:ackNumber/advance', (req, res, next) => {
  try {
    const { ackNumber } = req.params;
    const record = db.get(
      'SELECT * FROM refund_records WHERE acknowledgment_number = ? AND taxpayer_id = 1',
      [ackNumber]
    );
    if (!record) {
      return res.status(404).json({ error: 'Refund record not found.' });
    }
    const currentIndex = REFUND_STAGES.indexOf(record.current_status);
    if (currentIndex === -1 || currentIndex >= REFUND_STAGES.length - 1) {
      return res.json({ message: 'Refund is already at final stage.', record });
    }
    const nextStage = REFUND_STAGES[currentIndex + 1];
    db.run(
      `UPDATE refund_records
       SET current_status = ?, last_updated = datetime('now')
       WHERE id = ?`,
      [nextStage, record.id]
    );

    db.run(
      `INSERT INTO notifications (taxpayer_id, title, message, category, severity, is_read)
       VALUES (1, ?, ?, 'Refund', 'info', 0)`,
      [
        `Refund Status Updated (${record.assessment_year})`,
        `Refund status for Acknowledgment ${ackNumber} moved to "${nextStage}".`,
      ]
    );

    const updated = db.get('SELECT * FROM refund_records WHERE id = ?', [record.id]);
    res.json({
      message: `Simulated refund status advanced to "${nextStage}".`,
      record: updated,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
