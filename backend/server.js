/**
 * TaxEase – Online Income Tax Filing System (OITFS) Backend Server
 * ----------------------------------------------------------------
 * Express.js REST API + SQLite persistence via sql.js.
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase } = require('./database/db');

const dashboardRoutes = require('./routes/dashboard');
const profileRoutes = require('./routes/profile');
const documentsRoutes = require('./routes/documents');
const aisRoutes = require('./routes/ais');
const incomeRoutes = require('./routes/income');
const taxRoutes = require('./routes/tax');
const itrRoutes = require('./routes/itr');
const refundRoutes = require('./routes/refund');
const notificationsRoutes = require('./routes/notifications');
const assistantRoutes = require('./routes/assistant');
const feedbackRoutes = require('./routes/feedback');

function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'TaxEase – Online Income Tax Filing System (OITFS)',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api/documents', documentsRoutes);
  app.use('/api/ais', aisRoutes);
  app.use('/api/income', incomeRoutes);
  app.use('/api/tax', taxRoutes);
  app.use('/api/itr', itrRoutes);
  app.use('/api/refund', refundRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/assistant', assistantRoutes);
  app.use('/api/feedback', feedbackRoutes);

  // Serve built frontend in production if present
  const frontendDist = path.join(__dirname, '..', 'frontend', 'dist');
  app.use(express.static(frontendDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    const indexPath = path.join(frontendDist, 'index.html');
    if (require('fs').existsSync(indexPath)) {
      return res.sendFile(indexPath);
    }
    return next();
  });

  // Global error handler
  app.use((err, req, res, next) => {
    const status = err.statusCode || 500;
    console.error('[TaxEase API Error]', err.message);
    res.status(status).json({
      error: err.message || 'Internal server error.',
    });
  });

  return app;
}

const PORT = process.env.PORT || 5000;

async function startServer() {
  await initDatabase();
  const app = createApp();
  const server = app.listen(PORT, () => {
    console.log(`TaxEase Backend running on http://localhost:${PORT}`);
  });
  return server;
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('Failed to start TaxEase server:', err);
    process.exit(1);
  });
}

module.exports = { createApp, startServer };
