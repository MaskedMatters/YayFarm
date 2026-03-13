import { useEffect, useState } from 'react';
import { Printer, Plus, Trash2, X, Wifi, Clock, CheckCircle, AlertCircle, ChevronRight } from 'lucide-react';
import { io } from 'socket.io-client';

const PRINTER_MODELS = [
  'Bambu Lab P1S', 'Bambu Lab P1P', 'Bambu Lab X1C',
  'Bambu Lab X1E', 'Bambu Lab A1', 'Bambu Lab A1 Mini', 'Other',
];

// Map gcodeState -> badge config
function getStatusConfig(state) {
  if (!state || !state.connected) return { color: 'var(--text-secondary)', icon: AlertCircle, label: 'Offline' };
  switch (state.gcodeState) {
    case 'RUNNING': return { color: 'var(--accent-color)', icon: Clock, label: 'Printing' };
    case 'PAUSE':   return { color: '#ffb74d', icon: Clock, label: 'Paused' };
    case 'FINISH':  return { color: 'var(--success-color)', icon: CheckCircle, label: 'Finished' };
    case 'FAILED':  return { color: 'var(--error-color)', icon: AlertCircle, label: 'Failed' };
    default:        return { color: 'var(--success-color)', icon: CheckCircle, label: 'Idle' };
  }
}

function StatusBadge({ state }) {
  const { color, icon: Icon, label } = getStatusConfig(state);
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', color, fontSize: '0.8rem', fontWeight: 600 }}>
      <Icon size={14} /> {label}
    </span>
  );
}

function AddPrinterModal({ onClose, onAdded }) {
  const [form, setForm] = useState({ name: '', ip: '', accessCode: '', serialNumber: '', model: PRINTER_MODELS[0] });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/printers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.msg || 'Failed to add printer.');
      onAdded(data);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 100, padding: '2rem' }}>
      <div className="glass-panel auth-container" style={{ maxWidth: '480px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.3rem', fontWeight: 700 }}>Add Bambu Lab Printer</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <X size={20} />
          </button>
        </div>

        {error && <div className="error-message" style={{ marginBottom: '1rem' }}>{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="form-group">
            <label>Printer Name</label>
            <input name="name" placeholder="My P1S" value={form.name} onChange={handleChange} required />
          </div>
          <div className="form-group">
            <label>Model</label>
            <select name="model" value={form.model} onChange={handleChange}
              style={{ padding: '0.85rem 1rem', borderRadius: '8px', border: '1px solid var(--panel-border)', background: 'rgba(0,0,0,0.2)', color: 'var(--text-primary)', fontSize: '1rem' }}>
              {PRINTER_MODELS.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label>IP Address</label>
            <input name="ip" placeholder="192.168.1.100" value={form.ip} onChange={handleChange} required />
          </div>
          <div className="form-group">
            <label>Serial Number <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>(found in printer settings)</span></label>
            <input name="serialNumber" placeholder="01S00C123456789" value={form.serialNumber} onChange={handleChange} required />
          </div>
          <div className="form-group">
            <label>Access Code <span style={{ color: 'var(--text-secondary)', fontWeight: 400 }}>(from LAN Only settings)</span></label>
            <input name="accessCode" placeholder="12345678" value={form.accessCode} onChange={handleChange} required />
          </div>

          <div style={{ display: 'flex', gap: '1rem' }}>
            <button type="button" onClick={onClose}
              style={{ flex: 1, padding: '0.85rem', borderRadius: '8px', border: '1px solid var(--panel-border)', background: 'transparent', color: 'var(--text-secondary)', fontWeight: 600, cursor: 'pointer' }}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" style={{ flex: 1, margin: 0 }} disabled={loading}>
              {loading ? 'Connecting...' : 'Add Printer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function PrintersPage({ onPrinterCountChange, onViewPrinter }) {
  const [printers, setPrinters] = useState([]);
  const [printerStates, setPrinterStates] = useState({});
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);

  // Subscribe to real-time overview updates
  useEffect(() => {
    const socket = io({ path: '/socket.io', transports: ['websocket'] });
    socket.on('printers:overview', (states) => setPrinterStates(states));
    return () => socket.disconnect();
  }, []);

  const fetchPrinters = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/printers', { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      setPrinters(data);
      onPrinterCountChange?.(data.length);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchPrinters(); }, []);

  const handleAdded = (printer) => {
    const updated = [printer, ...printers];
    setPrinters(updated);
    onPrinterCountChange?.(updated.length);
  };

  const handleDelete = async (id) => {
    if (!confirm('Remove this printer?')) return;
    try {
      const token = localStorage.getItem('token');
      await fetch(`/api/printers/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` } });
      const updated = printers.filter(p => p._id !== id);
      setPrinters(updated);
      onPrinterCountChange?.(updated.length);
    } catch (err) { console.error(err); }
  };

  return (
    <>
      {showModal && <AddPrinterModal onClose={() => setShowModal(false)} onAdded={handleAdded} />}

      <div style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>Printers</h1>
          <p style={{ color: 'var(--text-secondary)', marginTop: '0.35rem' }}>Manage and monitor all your 3D printers.</p>
        </div>
        <button className="btn-primary" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }} onClick={() => setShowModal(true)}>
          <Plus size={18} /> Add Printer
        </button>
      </div>

      {loading ? (
        <p style={{ color: 'var(--text-secondary)' }}>Loading printers...</p>
      ) : printers.length === 0 ? (
        <div className="glass-panel" style={{ padding: '3rem', textAlign: 'center' }}>
          <Printer size={48} color="var(--text-secondary)" style={{ marginBottom: '1rem' }} />
          <h3 style={{ marginBottom: '0.5rem' }}>No Printers Yet</h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>Add your first Bambu Lab printer to get started.</p>
          <button className="btn-primary" onClick={() => setShowModal(true)} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}>
            <Plus size={18} /> Add Printer
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.5rem' }}>
          {printers.map(printer => {
            const state = printerStates[printer._id];
            const isRunning = state?.gcodeState === 'RUNNING';
            return (
              <div key={printer._id} className="glass-panel" style={{ padding: '1.5rem', cursor: 'default' }}>
                {/* Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    <div style={{ padding: '0.6rem', background: 'rgba(0,210,255,0.1)', borderRadius: '8px' }}>
                      <Printer size={20} color="var(--accent-color)" />
                    </div>
                    <div>
                      <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>{printer.name}</h3>
                      <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{printer.model}</p>
                    </div>
                  </div>
                  <button onClick={() => handleDelete(printer._id)}
                    style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
                    onMouseEnter={e => e.currentTarget.style.color = 'var(--error-color)'}
                    onMouseLeave={e => e.currentTarget.style.color = 'var(--text-secondary)'}>
                    <Trash2 size={18} />
                  </button>
                </div>

                {/* Status + IP */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', fontSize: '0.85rem', marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-secondary)' }}>
                    <Wifi size={14} /> <span style={{ fontFamily: 'monospace' }}>{printer.ip}</span>
                  </div>
                  <StatusBadge state={state} />
                </div>

                {/* Print progress bar (if printing) */}
                {isRunning && (
                  <div style={{ marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '0.4rem' }}>
                      <span>{state.subtaskName || 'Printing...'}</span>
                      <span>{state.mcPercent}%</span>
                    </div>
                    <div style={{ height: '4px', background: 'rgba(255,255,255,0.1)', borderRadius: '2px' }}>
                      <div style={{ height: '100%', width: `${state.mcPercent}%`, background: 'var(--accent-color)', borderRadius: '2px', transition: 'width 0.5s ease' }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.3rem' }}>
                      <span>Layer {state.layerNum} / {state.totalLayerNum}</span>
                      <span>{Math.floor(state.mcRemainingTime / 60)}h {state.mcRemainingTime % 60}m left</span>
                    </div>
                  </div>
                )}

                {/* Temps row */}
                {state?.connected && (
                  <div style={{ display: 'flex', gap: '1rem', fontSize: '0.8rem', color: 'var(--text-secondary)', marginBottom: '1rem' }}>
                    <span>🌡 Nozzle: <b style={{ color: 'var(--text-primary)' }}>{state.nozzleTemper?.toFixed(0)}°C</b></span>
                    <span>🛏 Bed: <b style={{ color: 'var(--text-primary)' }}>{state.bedTemper?.toFixed(0)}°C</b></span>
                  </div>
                )}

                {/* View button */}
                <button
                  onClick={() => onViewPrinter(printer)}
                  style={{ width: '100%', padding: '0.6rem', borderRadius: '6px', border: '1px solid var(--panel-border)', background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.4rem', fontSize: '0.85rem', transition: 'all 0.2s' }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent-color)'; e.currentTarget.style.color = 'var(--accent-color)'; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--panel-border)'; e.currentTarget.style.color = 'var(--text-secondary)'; }}>
                  View Details <ChevronRight size={14} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
