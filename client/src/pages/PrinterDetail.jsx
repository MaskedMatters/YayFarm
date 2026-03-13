import { useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import {
  ArrowLeft, Thermometer, Wind, Lightbulb, LightbulbOff,
  MoveHorizontal, MoveVertical, ChevronUp, ChevronDown,
  ChevronLeft, ChevronRight, Camera, Layers, Clock, CheckCircle, AlertCircle
} from 'lucide-react';

// ─── Helpers ────────────────────────────────────────────────────────────────

function statePill(gcodeState, connected) {
  if (!connected) return { label: 'Offline', color: 'var(--text-secondary)' };
  const map = {
    RUNNING: { label: 'Printing', color: 'var(--accent-color)' },
    PAUSE: { label: 'Paused', color: '#ffb74d' },
    FINISH: { label: 'Finished', color: 'var(--success-color)' },
    FAILED: { label: 'Failed', color: 'var(--error-color)' },
    IDLE: { label: 'Idle', color: 'var(--success-color)' },
  };
  return map[gcodeState] || { label: gcodeState, color: 'var(--text-secondary)' };
}

function TempGauge({ label, current, target }) {
  const pct = target > 0 ? Math.min((current / target) * 100, 100) : 0;
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.25rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</p>
      <p style={{ fontSize: '1.5rem', fontWeight: 700 }}>
        {current?.toFixed(1) ?? '—'}°C
        <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginLeft: '0.3rem' }}>/ {target ?? 0}°</span>
      </p>
      <div style={{ height: '3px', background: 'rgba(255,255,255,0.08)', borderRadius: '2px', marginTop: '0.5rem' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: pct > 80 ? 'var(--error-color)' : 'var(--accent-color)', borderRadius: '2px', transition: 'width 0.5s' }} />
      </div>
    </div>
  );
}

function FanBar({ label, speed, maxSpeed = 255 }) {
  const pct = Math.round((speed / maxSpeed) * 100);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.85rem' }}>
      <span style={{ width: '100px', color: 'var(--text-secondary)', flexShrink: 0 }}>{label}</span>
      <div style={{ flex: 1, height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '3px' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: 'var(--accent-color)', borderRadius: '3px', transition: 'width 0.5s' }} />
      </div>
      <span style={{ width: '35px', textAlign: 'right' }}>{pct}%</span>
    </div>
  );
}

// ─── Sub-panels ───────────────────────────────────────────────────────────────

function setTemp(printerId, type, temp) {
  const token = localStorage.getItem('token');
  fetch(`/api/printers/${printerId}/command/temp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ type, temp: parseInt(temp) }),
  });
}

function sendCommand(printerId, endpoint, body) {
  const token = localStorage.getItem('token');
  fetch(`/api/printers/${printerId}/command/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  });
}

function ControlsPanel({ printer, state }) {
  const [bedTarget, setBedTarget] = useState(String(state?.bedTargetTemper ?? 0));
  const [nozzleTarget, setNozzleTarget] = useState(String(state?.nozzleTargetTemper ?? 0));
  const lightOn = state?.lights?.find(l => l.node === 'chamber_light')?.mode === 'on';

  // Keep inputs in sync with state when not editing
  useEffect(() => {
    setBedTarget(String(state?.bedTargetTemper ?? 0));
    setNozzleTarget(String(state?.nozzleTargetTemper ?? 0));
  }, [state?.bedTargetTemper, state?.nozzleTargetTemper]);

  const jog = (axis, dist) => sendCommand(printer._id, 'move', { axis, distance: dist });
  const toggleLight = () => sendCommand(printer._id, 'light', { mode: lightOn ? 'off' : 'on' });

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
      {/* Toolhead Jog */}
      <div className="glass-panel" style={{ padding: '1.25rem' }}>
        <h4 style={{ marginBottom: '1rem', color: 'var(--text-secondary)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Toolhead / Bed Jog</h4>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.75rem' }}>XY — 10mm steps</p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem', width: '140px', margin: '0 auto 1rem' }}>
          <div />
          <button className="nav-btn" style={{ justifyContent: 'center', padding: '0.6rem' }} onClick={() => jog('Y', 10)}><ChevronUp size={18} /></button>
          <div />
          <button className="nav-btn" style={{ justifyContent: 'center', padding: '0.6rem' }} onClick={() => jog('X', -10)}><ChevronLeft size={18} /></button>
          <button className="nav-btn" style={{ justifyContent: 'center', padding: '0.6rem', color: 'var(--accent-color)' }}>⌂</button>
          <button className="nav-btn" style={{ justifyContent: 'center', padding: '0.6rem' }} onClick={() => jog('X', 10)}><ChevronRight size={18} /></button>
          <div />
          <button className="nav-btn" style={{ justifyContent: 'center', padding: '0.6rem' }} onClick={() => jog('Y', -10)}><ChevronDown size={18} /></button>
          <div />
        </div>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginBottom: '0.5rem', textAlign: 'center' }}>Z — 1mm steps</p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem' }}>
          <button className="nav-btn" style={{ padding: '0.6rem 1rem' }} onClick={() => jog('Z', 1)}>Z+ ↑</button>
          <button className="nav-btn" style={{ padding: '0.6rem 1rem' }} onClick={() => jog('Z', -1)}>Z− ↓</button>
        </div>
      </div>

      {/* Lights + Temps */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {/* Light toggle */}
        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <h4 style={{ marginBottom: '1rem', color: 'var(--text-secondary)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Chamber Light</h4>
          <button
            onClick={toggleLight}
            style={{
              width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid',
              borderColor: lightOn ? 'var(--accent-color)' : 'var(--panel-border)',
              background: lightOn ? 'rgba(0,210,255,0.1)' : 'transparent',
              color: lightOn ? 'var(--accent-color)' : 'var(--text-secondary)',
              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', fontWeight: 600, transition: 'all 0.2s'
            }}>
            {lightOn ? <Lightbulb size={16} /> : <LightbulbOff size={16} />}
            {lightOn ? 'Light On' : 'Light Off'}
          </button>
        </div>

        {/* Temperature set */}
        <div className="glass-panel" style={{ padding: '1.25rem' }}>
          <h4 style={{ marginBottom: '1rem', color: 'var(--text-secondary)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Set Temperatures</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {[
              { label: 'Nozzle (°C)', val: nozzleTarget, set: setNozzleTarget, type: 'nozzle', max: 300 },
              { label: 'Bed (°C)', val: bedTarget, set: setBedTarget, type: 'bed', max: 120 },
            ].map(({ label, val, set, type, max }) => (
              <div key={type} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <label style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', width: '80px', flexShrink: 0 }}>{label}</label>
                <input type="number" value={val} min={0} max={max}
                  onChange={e => set(e.target.value)}
                  style={{ flex: 1, padding: '0.4rem 0.6rem', borderRadius: '6px', border: '1px solid var(--panel-border)', background: 'rgba(0,0,0,0.2)', color: 'var(--text-primary)', fontSize: '0.95rem' }}
                />
                <button onClick={() => setTemp(printer._id, type, val)}
                  className="btn-primary" style={{ margin: 0, padding: '0.4rem 0.75rem', fontSize: '0.8rem' }}>Set</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function AMSPanel({ ams }) {
  if (!ams || ams.length === 0) {
    return <p style={{ color: 'var(--text-secondary)' }}>No AMS unit detected.</p>;
  }

  const SWATCH_COLORS = {
    'PLA': '#a0d4a0', 'PETG': '#a0c0e0', 'ABS': '#e0c0a0',
    'TPU': '#e0a0c0', 'PA': '#d0d0a0', 'PC': '#c0a0d0',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {ams.map(unit => (
        <div key={unit.id} className="glass-panel" style={{ padding: '1.25rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <h4 style={{ fontWeight: 600 }}>AMS Unit {parseInt(unit.id) + 1}</h4>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              💧 Humidity: {unit.humidity ?? '—'} &nbsp;|&nbsp; 🌡 {unit.temp ?? '—'}°C
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem' }}>
            {(unit.tray || []).map((tray, i) => (
              <div key={i} style={{ textAlign: 'center' }}>
                <div style={{
                  width: '40px', height: '40px', borderRadius: '50%', margin: '0 auto 0.5rem',
                  background: tray.color ? `#${tray.color.slice(0, 6)}` : 'rgba(255,255,255,0.1)',
                  border: '2px solid rgba(255,255,255,0.15)',
                }} />
                <p style={{ fontSize: '0.75rem', fontWeight: 600 }}>{tray.name || '—'}</p>
                <p style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>
                  {tray.remain != null ? `${tray.remain}%` : '—'}
                </p>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function PrinterDetail({ printer, onBack }) {
  const [state, setState] = useState(null);
  const [activePanel, setActivePanel] = useState('overview');
  const token = localStorage.getItem('token');

  useEffect(() => {
    const socket = io({ path: '/socket.io', transports: ['websocket'] });
    socket.on(`printer:status:${printer._id}`, (s) => setState(s));
    // Also fetch initial overview to pre-populate
    socket.on('printers:overview', (states) => {
      if (states[printer._id]) setState(states[printer._id]);
    });
    return () => socket.disconnect();
  }, [printer._id]);

  const pill = statePill(state?.gcodeState, state?.connected);
  const cameraUrl = `/api/printers/${printer._id}/camera?token=${token}`;

  const PANELS = ['overview', 'controls', 'ams'];

  return (
    <div>
      {/* Back + Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2rem' }}>
        <button onClick={onBack} className="nav-btn" style={{ padding: '0.5rem 0.75rem', width: 'auto' }}>
          <ArrowLeft size={16} /> Back
        </button>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>{printer.name}</h1>
            <span style={{ padding: '0.2rem 0.65rem', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 600, background: `${pill.color}22`, color: pill.color, border: `1px solid ${pill.color}55` }}>
              {pill.label}
            </span>
          </div>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.2rem' }}>{printer.model} &nbsp;·&nbsp; {printer.ip}</p>
        </div>
      </div>

      {/* Top row: Camera + Progress */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '1.5rem' }}>
        {/* Camera */}
        <div className="glass-panel" style={{ padding: '1rem', aspectRatio: '16/9', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#000', overflow: 'hidden', borderRadius: '12px' }}>
          {state?.connected ? (
            <img
              src={cameraUrl}
              alt="Live camera"
              style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
              onError={e => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
            />
          ) : null}
          <div style={{ display: state?.connected ? 'none' : 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
            <Camera size={32} />
            <p style={{ fontSize: '0.85rem' }}>{state?.connected ? 'Camera unavailable' : 'Printer offline'}</p>
          </div>
        </div>

        {/* Print progress + temps */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Progress */}
          <div className="glass-panel" style={{ padding: '1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Print Progress</span>
              <span style={{ fontWeight: 700 }}>{state?.mcPercent ?? 0}%</span>
            </div>
            <div style={{ height: '8px', background: 'rgba(255,255,255,0.08)', borderRadius: '4px', marginBottom: '0.75rem' }}>
              <div style={{ height: '100%', width: `${state?.mcPercent ?? 0}%`, background: 'linear-gradient(90deg, var(--accent-color), #0099cc)', borderRadius: '4px', transition: 'width 0.5s' }} />
            </div>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>
              {state?.subtaskName || 'No active print'}
            </p>
            <div style={{ display: 'flex', gap: '1.5rem', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              <span><Layers size={12} style={{ verticalAlign: 'middle', marginRight: '0.3rem' }} />Layer {state?.layerNum ?? 0} / {state?.totalLayerNum ?? 0}</span>
              <span><Clock size={12} style={{ verticalAlign: 'middle', marginRight: '0.3rem' }} />{state?.mcRemainingTime ? `${Math.floor(state.mcRemainingTime / 60)}h ${state.mcRemainingTime % 60}m` : '—'} left</span>
            </div>
          </div>

          {/* Temps */}
          <div className="glass-panel" style={{ padding: '1.25rem' }}>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '1rem' }}>Temperatures</p>
            <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
              <TempGauge label="Nozzle" current={state?.nozzleTemper} target={state?.nozzleTargetTemper} />
              <TempGauge label="Bed" current={state?.bedTemper} target={state?.bedTargetTemper} />
              <TempGauge label="Chamber" current={state?.chamberTemper} target={null} />
            </div>
          </div>

          {/* Fans */}
          <div className="glass-panel" style={{ padding: '1.25rem' }}>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '1rem' }}>Fan Speeds</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
              <FanBar label="Cooling" speed={state?.coolingFanSpeed ?? 0} />
              <FanBar label="Aux" speed={state?.bigFan1Speed ?? 0} />
              <FanBar label="Chamber" speed={state?.bigFan2Speed ?? 0} />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom panel tabs */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem' }}>
        {PANELS.map(p => (
          <button key={p} onClick={() => setActivePanel(p)}
            className={`nav-btn ${activePanel === p ? 'active' : ''}`}
            style={{ width: 'auto', textTransform: 'capitalize' }}>
            {p}
          </button>
        ))}
      </div>

      {activePanel === 'overview' && (
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: '1rem' }}>
            {[
              { label: 'State', value: state?.gcodeState ?? 'Unknown' },
              { label: 'Nozzle Temp', value: `${state?.nozzleTemper?.toFixed(1) ?? '—'}°C → ${state?.nozzleTargetTemper ?? 0}°C` },
              { label: 'Bed Temp', value: `${state?.bedTemper?.toFixed(1) ?? '—'}°C → ${state?.bedTargetTemper ?? 0}°C` },
              { label: 'Chamber', value: `${state?.chamberTemper?.toFixed(1) ?? '—'}°C` },
              { label: 'Print Progress', value: `${state?.mcPercent ?? 0}%` },
              { label: 'Layers', value: `${state?.layerNum ?? 0} / ${state?.totalLayerNum ?? 0}` },
              { label: 'Time Left', value: state?.mcRemainingTime ? `${Math.floor(state.mcRemainingTime / 60)}h ${state.mcRemainingTime % 60}m` : '—' },
              { label: 'Cooling Fan', value: `${Math.round(((state?.coolingFanSpeed ?? 0) / 255) * 100)}%` },
            ].map(({ label, value }) => (
              <div key={label}>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</p>
                <p style={{ fontWeight: 600, marginTop: '0.2rem' }}>{value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activePanel === 'controls' && <ControlsPanel printer={printer} state={state} />}
      {activePanel === 'ams' && (
        <div>
          <AMSPanel ams={state?.ams} />
        </div>
      )}
    </div>
  );
}
