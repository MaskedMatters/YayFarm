const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/auth');
const Printer = require('../models/Printer');
const bambuService = require('../services/bambuService');
const { spawn } = require('child_process');

// @route   GET /api/printers/:id/status
// @desc    Get current cached status of a printer
// @access  Protected
router.get('/:id/status', authMiddleware, (req, res) => {
  const state = bambuService.getState(req.params.id);
  if (!state) return res.status(404).json({ msg: 'Printer not connected or not found.' });
  res.json(state);
});

// @route   POST /api/printers/:id/command/light
// @desc    Toggle chamber light
// @access  Protected
router.post('/:id/command/light', authMiddleware, (req, res) => {
  const { mode } = req.body; // 'on' or 'off'
  const ok = bambuService.sendCommand(req.params.id, {
    system: {
      command: 'ledctrl',
      led_node: 'chamber_light',
      led_mode: mode || 'on',
      led_on_time: 500,
      led_off_time: 500,
      loop_times: 1,
      interval_time: 1000,
    }
  });
  res.json({ success: ok });
});

// @route   POST /api/printers/:id/command/temp
// @desc    Set bed or nozzle temperature
// @access  Protected
router.post('/:id/command/temp', authMiddleware, (req, res) => {
  const { type, temp } = req.body; // type: 'bed' | 'nozzle', temp: number
  let gcode;
  if (type === 'bed') gcode = `M140 S${temp}\n`;
  else if (type === 'nozzle') gcode = `M104 S${temp}\n`;
  else return res.status(400).json({ msg: 'Invalid type. Use bed or nozzle.' });

  const ok = bambuService.sendCommand(req.params.id, {
    print: { command: 'gcode_line', sequence_id: '0', param: gcode, user_id: '1234567890' }
  });
  res.json({ success: ok });
});

// @route   POST /api/printers/:id/command/fan
// @desc    Set fan speed (0-255)
// @access  Protected
router.post('/:id/command/fan', authMiddleware, (req, res) => {
  const { fan, speed } = req.body; // fan: 'cooling'|'big1'|'big2', speed: 0-255
  const fanMap = { cooling: 1, big1: 2, big2: 3 };
  const p = fanMap[fan] ?? 1;
  const ok = bambuService.sendCommand(req.params.id, {
    print: { command: 'gcode_line', sequence_id: '0', param: `M106 P${p} S${speed}\n`, user_id: '1234567890' }
  });
  res.json({ success: ok });
});

// @route   POST /api/printers/:id/command/move
// @desc    Jog the toolhead or bed
// @access  Protected
router.post('/:id/command/move', authMiddleware, (req, res) => {
  const { axis, distance } = req.body; // axis: X/Y/Z, distance: mm (+ or -)
  const speed = axis === 'Z' ? 600 : 3000;
  const gcode = `G91\nG1 ${axis}${distance} F${speed}\nG90\n`;
  const ok = bambuService.sendCommand(req.params.id, {
    print: { command: 'gcode_line', sequence_id: '0', param: gcode, user_id: '1234567890' }
  });
  res.json({ success: ok });
});

// @route   GET /api/printers/:id/camera
// @desc    Proxy Bambu Lab RTSP camera as MJPEG stream
// @access  Protected (via token query param for browser <img> src usage)
router.get('/:id/camera', async (req, res) => {
  // Allow token in query string since <img> can't send headers
  const token = req.query.token || req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ msg: 'No token' });

  const jwt = require('jsonwebtoken');
  try {
    jwt.verify(token, process.env.JWT_SECRET || 'supersecretjwtkey_change_in_production');
  } catch (e) {
    return res.status(401).json({ msg: 'Invalid token' });
  }

  try {
    const printer = await Printer.findById(req.params.id);
    if (!printer) return res.status(404).json({ msg: 'Printer not found' });

    const rtspUrl = `rtsps://${printer.ip}/streaming/live/1`;

    res.setHeader('Content-Type', 'multipart/x-mixed-replace; boundary=frame');
    res.setHeader('Transfer-Encoding', 'chunked');
    res.setHeader('Cache-Control', 'no-store, no-cache');

    const ffmpeg = spawn('ffmpeg', [
      '-rtsp_transport', 'tcp',
      '-i', rtspUrl,
      '-vf', 'fps=15,scale=1280:720',
      '-f', 'mjpeg',
      '-q:v', '5',
      'pipe:1',
    ], { stdio: ['ignore', 'pipe', 'ignore'] });

    // Wrap raw JPEG frames as MJPEG multipart
    let buffer = Buffer.alloc(0);
    const jpegStart = Buffer.from([0xff, 0xd8]);
    const jpegEnd = Buffer.from([0xff, 0xd9]);

    ffmpeg.stdout.on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      let startIdx = 0;
      while (true) {
        const start = buffer.indexOf(jpegStart, startIdx);
        if (start === -1) break;
        const end = buffer.indexOf(jpegEnd, start + 2);
        if (end === -1) break;
        const frame = buffer.subarray(start, end + 2);
        const header = `--frame\r\nContent-Type: image/jpeg\r\nContent-Length: ${frame.length}\r\n\r\n`;
        res.write(header);
        res.write(frame);
        res.write('\r\n');
        startIdx = end + 2;
      }
      if (startIdx > 0) buffer = buffer.subarray(startIdx);
    });

    req.on('close', () => {
      ffmpeg.kill('SIGKILL');
    });

    ffmpeg.on('exit', (code) => {
      console.log(`[Camera] ffmpeg exited with code ${code} for printer ${req.params.id}`);
      if (!res.writableEnded) res.end();
    });

  } catch (err) {
    console.error('[Camera] Error:', err.message);
    res.status(500).send('Camera error');
  }
});

module.exports = router;
