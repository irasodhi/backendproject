// Environment setup
require('dotenv').config({ path: require('path').join(__dirname, '.env') });
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');

// ── Route Imports ────────────────────────────────────────────────────
const authRoutes         = require('./routes/auth');
const reportRoutes       = require('./routes/reports');
const claimRoutes        = require('./routes/claims');
const notificationRoutes = require('./routes/notifications');

const app  = express();
const PORT = process.env.PORT || 5000;

// ── Middleware ───────────────────────────────────────────────────────
app.use(cors({
  origin: true,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ── MongoDB Connection (Cached for Serverless) ───────────────────────
const connectDB = async () => {
  if (mongoose.connection.readyState >= 1) {
    return;
  }
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI environment variable is missing in Vercel settings');
  }
  const conn = await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 7000,
  });
  console.log(`✅ MongoDB Atlas connected: ${conn.connection.host}`);
};

// Ensure database is connected before handling any API request
app.use(async (req, res, next) => {
  try {
    await connectDB();
    next();
  } catch (err) {
    console.error('❌ Database connection error:', err.message);
    return res.status(500).json({
      success: false,
      message: `Database connection failed: ${err.message}. If using MongoDB Atlas, ensure Network Access allows 0.0.0.0/0.`
    });
  }
});

// ── Static Files & React Frontend Serving ────────────────────────────
const clientDistPath = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientDistPath, { maxAge: '1h' }));

// ── Health Check ─────────────────────────────────────────────────────
app.get('/api', (req, res) => {
  res.json({
    success: true,
    message: '🎓 CampusFind API is running!',
    version: '1.0.0',
    endpoints: {
      auth:          '/api/auth   (signup, login, me, profile, users)',
      reports:       '/api/reports',
      claims:        '/api/claims',
      notifications: '/api/notifications',
    },
  });
});

// ── API Routes (Supports both /api/* and rewritten /* routes) ────────
app.use('/api/auth',          authRoutes);
app.use('/api/reports',       reportRoutes);
app.use('/api/claims',        claimRoutes);
app.use('/api/notifications', notificationRoutes);

app.use('/auth',          authRoutes);
app.use('/reports',       reportRoutes);
app.use('/claims',        claimRoutes);
app.use('/notifications', notificationRoutes);

// ── API 404 Handler ──────────────────────────────────────────────────
app.use('/api', (req, res) => {
  res.status(404).json({ success: false, message: `Route ${req.originalUrl} not found.` });
});

// ── React SPA Fallback (serves React app for all frontend routes) ────
app.get(/.*/, (req, res) => {
  res.sendFile(path.join(clientDistPath, 'index.html'));
});

// ── Global Error Handler ─────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[UNHANDLED ERROR]', err.stack);
  res.status(500).json({ success: false, message: err.message || 'Internal Server Error' });
});

// ── Server Start (When run standalone locally) ───────────────────────
if (require.main === module) {
  connectDB().then(() => {
    app.listen(PORT, () => {
      console.log(`🚀 CampusFind server running on http://localhost:${PORT}`);
      console.log(`📋 React app & API available at http://localhost:${PORT}/`);
    });
  });
}

module.exports = app;
