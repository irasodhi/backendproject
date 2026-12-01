const express = require('express');
const router = express.Router();
const Notification = require('../models/Notification');
const { optionalAuth } = require('../middleware/auth');

// ─── GET /api/notifications ─────────────────────────────────────────
router.get('/', optionalAuth, async (req, res) => {
  try {
    const email = (req.query.email || (req.user ? req.user.useremail : '')).toLowerCase().trim();
    const filter = email ? { recipientEmail: email } : {};
    const notifications = await Notification.find(filter).lean().sort({ createdAt: -1 }).limit(50);
    res.json({ success: true, notifications });
  } catch (err) {
    console.error('[GET NOTIFICATIONS ERROR]', err.message);
    res.status(500).json({ success: false, message: 'Server error fetching notifications.' });
  }
});

// ─── POST /api/notifications ────────────────────────────────────────
router.post('/', optionalAuth, async (req, res) => {
  try {
    const { recipientEmail, senderEmail, senderName, type, message, reportId, claimId } = req.body;
    if (!recipientEmail || !message) {
      return res.status(400).json({ success: false, message: 'recipientEmail and message are required.' });
    }
    const notif = await Notification.create({
      recipientEmail: recipientEmail.toLowerCase().trim(),
      senderEmail: (senderEmail || (req.user ? req.user.useremail : '')).toLowerCase().trim(),
      senderName: senderName || (req.user ? req.user.username : 'CampusFind User'),
      type: type || 'Alert',
      message: message.trim(),
      reportId: reportId || '',
      claimId: claimId || '',
    });
    res.status(201).json({ success: true, notification: notif });
  } catch (err) {
    console.error('[CREATE NOTIFICATION ERROR]', err.message);
    res.status(500).json({ success: false, message: 'Server error creating notification.' });
  }
});

// ─── PUT /api/notifications/read-all ────────────────────────────────
router.put('/read-all', optionalAuth, async (req, res) => {
  try {
    const email = (req.query.email || (req.user ? req.user.useremail : '')).toLowerCase().trim();
    if (email) {
      await Notification.updateMany({ recipientEmail: email, isRead: false }, { isRead: true });
    }
    res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// ─── DELETE /api/notifications/clear ────────────────────────────────
router.delete('/clear', optionalAuth, async (req, res) => {
  try {
    const email = (req.query.email || (req.user ? req.user.useremail : '')).toLowerCase().trim();
    if (email) {
      await Notification.deleteMany({ recipientEmail: email });
    }
    res.json({ success: true, message: 'Notifications cleared.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

// ─── DELETE /api/notifications/:id ──────────────────────────────────
router.delete('/:id', optionalAuth, async (req, res) => {
  try {
    await Notification.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Notification deleted.' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Server error.' });
  }
});

module.exports = router;

