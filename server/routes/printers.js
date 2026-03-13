const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Printer = require('../models/Printer');

// @route   GET /api/printers
// @desc    Get all printers
// @access  Protected
router.get('/', authMiddleware, async (req, res) => {
  try {
    const printers = await Printer.find().sort({ createdAt: -1 });
    res.json(printers);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST /api/printers
// @desc    Add a new printer
// @access  Protected
router.post('/', authMiddleware, async (req, res) => {
  const { name, ip, accessCode, serialNumber, model } = req.body;

  if (!name || !ip || !accessCode) {
    return res.status(400).json({ msg: 'Name, IP, and Access Code are required.' });
  }

  try {
    const existing = await Printer.findOne({ ip });
    if (existing) {
      return res.status(400).json({ msg: 'A printer with that IP already exists.' });
    }

    const printer = new Printer({ name, ip, accessCode, serialNumber, model });
    await printer.save();

    // Immediately connect to MQTT if we have a serial number
    if (serialNumber) {
      const bambuService = require('../services/bambuService');
      bambuService.connect(printer);
    }

    res.status(201).json(printer);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   DELETE /api/printers/:id
// @desc    Remove a printer
// @access  Protected
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const printer = await Printer.findByIdAndDelete(req.params.id);
    if (!printer) return res.status(404).json({ msg: 'Printer not found.' });
    res.json({ msg: 'Printer removed.' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
