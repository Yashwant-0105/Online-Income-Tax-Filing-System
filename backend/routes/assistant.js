const express = require('express');
const router = express.Router();
const { answerTaxQuery, SUGGESTED_QUESTIONS } = require('../services/assistantService');

// GET /api/assistant/suggestions
router.get('/suggestions', (req, res) => {
  res.json({ suggestedQuestions: SUGGESTED_QUESTIONS });
});

// POST /api/assistant/query
router.post('/query', (req, res) => {
  const { query } = req.body || {};
  const response = answerTaxQuery(query);
  res.json(response);
});

module.exports = router;
