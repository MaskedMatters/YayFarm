const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const bambuService = require('./services/bambuService');
const Printer = require('./models/Printer');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

// Init Middleware
app.use(express.json({ extended: false }));
app.use(cors());

// Connect Database and auto-connect all printers
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/yayfarm');
    console.log('MongoDB Connected...');

    // Connect all stored printers to MQTT
    const printers = await Printer.find();
    console.log(`[Bambu] Found ${printers.length} printer(s) in DB, connecting...`);
    printers.forEach(p => {
      if (p.serialNumber) {
        bambuService.connect(p);
      } else {
        console.warn(`[Bambu] Skipping ${p.name} - no serial number`);
      }
    });
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
};
connectDB();

// Forward Bambu printer status events to connected WebSocket clients
bambuService.on('status', ({ printerId, state }) => {
  io.emit(`printer:status:${printerId}`, state);
  // Also emit an aggregated "all printers" event for the overview
  io.emit('printers:overview', bambuService.getAllStates());
});

// Socket.io connection handler
io.on('connection', (socket) => {
  console.log(`[Socket] Client connected: ${socket.id}`);

  // Send current states immediately on connect
  socket.emit('printers:overview', bambuService.getAllStates());

  socket.on('disconnect', () => {
    console.log(`[Socket] Client disconnected: ${socket.id}`);
  });
});

// Define Routes
app.use('/api/setup', require('./routes/setup'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/printers', require('./routes/printers'));
app.use('/api/printers', require('./routes/printerControl'));

// Make bambuService available to printer routes (for connect on add)
app.set('bambuService', bambuService);

// Placeholder ping route
app.get('/api/ping', (req, res) => res.json({ msg: 'pong' }));

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`Server started on port ${PORT}`));
