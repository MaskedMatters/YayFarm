const mongoose = require('mongoose');

const PrinterSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  ip: { type: String, required: true, trim: true },
  accessCode: { type: String, required: true },
  serialNumber: { type: String, trim: true },
  model: { type: String, default: 'Bambu Lab', trim: true },
  // Connection status is ephemeral, checked live
}, { timestamps: true });

module.exports = mongoose.model('Printer', PrinterSchema);
