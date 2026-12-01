const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipientEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    senderEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: '',
    },
    senderName: {
      type: String,
      trim: true,
      default: 'CampusFind User',
    },
    type: {
      type: String,
      default: 'Alert',
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    reportId: {
      type: String,
      default: '',
    },
    claimId: {
      type: String,
      default: '',
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    date: {
      type: String,
      default: () => new Date().toLocaleDateString(),
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Notification', notificationSchema);

