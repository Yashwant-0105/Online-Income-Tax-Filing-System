const express = require('express');
const router = express.Router();
const { db } = require('../database/db');

// GET /api/notifications
router.get('/', (req, res, next) => {
  try {
    const notifications = db.all(
      'SELECT * FROM notifications WHERE taxpayer_id = 1 ORDER BY id DESC'
    );
    const unreadCount = notifications.filter((n) => n.is_read === 0).length;
    res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/notifications/:id/read
router.patch('/:id/read', (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = db.get('SELECT * FROM notifications WHERE id = ? AND taxpayer_id = 1', [id]);
    if (!existing) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    db.run('UPDATE notifications SET is_read = 1 WHERE id = ?', [id]);
    res.json({ message: 'Notification marked as read.', id });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/notifications/read-all
router.patch('/read-all', (req, res, next) => {
  try {
    db.run('UPDATE notifications SET is_read = 1 WHERE taxpayer_id = 1');
    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
