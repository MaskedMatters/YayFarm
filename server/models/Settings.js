const mongoose = require('mongoose');

const SettingsSchema = new mongoose.Schema({
  organizationName: {
    type: String,
    required: true,
  },
  setupComplete: {
    type: Boolean,
    default: false,
  },
}, { timestamps: true });

module.exports = mongoose.model('Settings', SettingsSchema);
