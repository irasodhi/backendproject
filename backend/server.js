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
