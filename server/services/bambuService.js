/**
 * BambuService - Manages persistent MQTT connections to all Bambu Lab printers.
 *
 * Protocol details:
 *   - Port: 8883 (MQTT over TLS)
 *   - Username: "bblp"
 *   - Password: printer access code
 *   - Subscribe: device/{serial}/report
 *   - Publish:   device/{serial}/request
 *   - TLS: self-signed cert on printer, so rejectUnauthorized: false
 */

const mqtt = require('mqtt');
const EventEmitter = require('events');

class BambuService extends EventEmitter {
  constructor() {
    super();
    // Map of printerId -> { client, state, serial }
    this.connections = new Map();
  }

  /**
   * Connect to a printer via MQTT and begin receiving status updates.
   * @param {Object} printer - Mongoose printer document
   */
  connect(printer) {
    const { _id, ip, accessCode, serialNumber, name } = printer;
    const id = _id.toString();

    if (this.connections.has(id)) {
      console.log(`[Bambu] Already connected to ${name}`);
      return;
    }

    const url = `mqtts://${ip}:8883`;
    console.log(`[Bambu] Connecting to ${name} at ${url}`);

    const client = mqtt.connect(url, {
      username: 'bblp',
      password: accessCode,
      clientId: `yayfarm_${id}_${Date.now()}`,
      rejectUnauthorized: false,
      reconnectPeriod: 5000,
      connectTimeout: 10000,
    });

    // Initial state skeleton
    const state = {
      connected: false,
      printerId: id,
      printerName: name,
      gcodeState: 'IDLE',
      mcPercent: 0,
      mcRemainingTime: 0,
      layerNum: 0,
      totalLayerNum: 0,
      nozzleTemper: 0,
      nozzleTargetTemper: 0,
      bedTemper: 0,
      bedTargetTemper: 0,
      chamberTemper: 0,
      bigFan1Speed: 0,
      bigFan2Speed: 0,
      coolingFanSpeed: 0,
      lights: [],
      ams: null,
      subtaskName: '',
      lastUpdated: null,
    };

    this.connections.set(id, { client, state, serial: serialNumber });

    client.on('connect', () => {
      console.log(`[Bambu] Connected to ${name}`);
      state.connected = true;
      const topic = `device/${serialNumber}/report`;
      client.subscribe(topic, (err) => {
        if (err) console.error(`[Bambu] Subscribe error for ${name}:`, err.message);
        else console.log(`[Bambu] Subscribed to ${topic}`);
      });
      this.emit('status', { printerId: id, state: { ...state } });
    });

    client.on('message', (topic, payload) => {
      try {
        const msg = JSON.parse(payload.toString());
        this._handleMessage(id, state, msg);
      } catch (e) {
        console.error(`[Bambu] Failed to parse message from ${name}:`, e.message);
      }
    });

    client.on('error', (err) => {
      console.error(`[Bambu] MQTT error for ${name}:`, err.message);
    });

    client.on('offline', () => {
      console.log(`[Bambu] ${name} went offline`);
      state.connected = false;
      this.emit('status', { printerId: id, state: { ...state } });
    });

    client.on('reconnect', () => {
      console.log(`[Bambu] Reconnecting to ${name}...`);
    });
  }

  /**
   * Parse and merge incoming MQTT message into printer state.
   */
  _handleMessage(printerId, state, msg) {
    const print = msg.print;
    if (!print) return;

    if (print.gcode_state !== undefined) state.gcodeState = print.gcode_state;
    if (print.mc_percent !== undefined) state.mcPercent = print.mc_percent;
    if (print.mc_remaining_time !== undefined) state.mcRemainingTime = print.mc_remaining_time;
    if (print.layer_num !== undefined) state.layerNum = print.layer_num;
    if (print.total_layer_num !== undefined) state.totalLayerNum = print.total_layer_num;
    if (print.nozzle_temper !== undefined) state.nozzleTemper = print.nozzle_temper;
    if (print.nozzle_target_temper !== undefined) state.nozzleTargetTemper = print.nozzle_target_temper;
    if (print.bed_temper !== undefined) state.bedTemper = print.bed_temper;
    if (print.bed_target_temper !== undefined) state.bedTargetTemper = print.bed_target_temper;
    if (print.chamber_temper !== undefined) state.chamberTemper = print.chamber_temper;
    if (print.big_fan1_speed !== undefined) state.bigFan1Speed = parseInt(print.big_fan1_speed) || 0;
    if (print.big_fan2_speed !== undefined) state.bigFan2Speed = parseInt(print.big_fan2_speed) || 0;
    if (print.cooling_fan_speed !== undefined) state.coolingFanSpeed = parseInt(print.cooling_fan_speed) || 0;
    if (print.lights_report !== undefined) state.lights = print.lights_report;
    if (print.subtask_name !== undefined) state.subtaskName = print.subtask_name;

    // AMS data
    if (print.ams !== undefined && print.ams.ams) {
      state.ams = print.ams.ams.map(unit => ({
        id: unit.id,
        humidity: unit.humidity,
        temp: unit.temp,
        tray: (unit.tray || []).map(t => ({
          id: t.id,
          type: t.tray_type,
          color: t.tray_color,
          name: t.tray_sub_brands || t.tray_type,
          remain: t.remain,
        })),
      }));
    }

    state.lastUpdated = new Date().toISOString();
    this.emit('status', { printerId, state: { ...state } });
  }

  /**
   * Publish a command to a printer.
   * @param {string} printerId
   * @param {Object} payload - JSON command payload
   */
  sendCommand(printerId, payload) {
    const conn = this.connections.get(printerId);
    if (!conn) return false;
    const { client, serial } = conn;
    if (!conn.state.connected) return false;
    const topic = `device/${serial}/request`;
    client.publish(topic, JSON.stringify(payload));
    return true;
  }

  /** Get current state of a printer */
  getState(printerId) {
    const conn = this.connections.get(printerId);
    return conn ? conn.state : null;
  }

  /** Get all current states */
  getAllStates() {
    const states = {};
    for (const [id, { state }] of this.connections) {
      states[id] = state;
    }
    return states;
  }

  /** Disconnect a printer */
  disconnect(printerId) {
    const conn = this.connections.get(printerId);
    if (!conn) return;
    conn.client.end(true);
    this.connections.delete(printerId);
    console.log(`[Bambu] Disconnected ${printerId}`);
  }

  /** Disconnect all printers */
  disconnectAll() {
    for (const [id] of this.connections) {
      this.disconnect(id);
    }
  }
}

// Singleton
const bambuService = new BambuService();
module.exports = bambuService;
