const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Settings = require('../models/Settings');

// @route   GET /api/setup/status
// @desc    Check if initial setup has been completed
// @access  Public
router.get('/status', async (req, res) => {
  try {
    const settings = await Settings.findOne();
    if (!settings || !settings.setupComplete) {
      return res.json({ setupComplete: false });
    }
    res.json({ setupComplete: true, organizationName: settings.organizationName });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

// @route   POST /api/setup/initialize
// @desc    Initialize the application with first admin and settings
// @access  Public
router.post('/initialize', async (req, res) => {
  const { username, password, organizationName } = req.body;

  try {
    let settings = await Settings.findOne();
    if (settings && settings.setupComplete) {
      return res.status(400).json({ msg: 'Setup is already complete.' });
    }

    if (!username || !password || !organizationName) {
      return res.status(400).json({ msg: 'Please enter all fields' });
    }

    // Hash password
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // Create first admin user
    const user = new User({
        username,
        password: hashedPassword,
        role: 'admin'
    });
    await user.save();

    // Save global settings
    if (!settings) {
        settings = new Settings({
            organizationName,
            setupComplete: true
        });
    } else {
        settings.organizationName = organizationName;
        settings.setupComplete = true;
    }
    await settings.save();

    res.json({ msg: 'Setup completed successfully!' });
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server Error');
  }
});

module.exports = router;
