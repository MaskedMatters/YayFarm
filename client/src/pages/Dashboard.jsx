import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LayoutDashboard, Printer, Settings, LogOut, Activity } from 'lucide-react';
import PrintersPage from './PrintersPage';
import PrinterDetail from './PrinterDetail';

const MOCK_LOGS = [
  { time: '00:00:01', level: 'info', msg: 'System initialized successfully.' },
  { time: '00:00:02', level: 'info', msg: 'MongoDB connection established.' },
  { time: '00:00:03', level: 'info', msg: 'API server listening on port 5000.' },
  { time: '00:00:05', level: 'warn', msg: 'No printers have been configured yet.' },
];

const NAV_ITEMS = [
  { icon: LayoutDashboard, label: 'Overview', key: 'overview' },
  { icon: Printer, label: 'Printers', key: 'printers' },
  { icon: Settings, label: 'Settings', key: 'settings' },
];

export default function Dashboard() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [printerCount, setPrinterCount] = useState(0);
  const [selectedPrinter, setSelectedPrinter] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) { navigate('/login'); return; }
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      setUser(payload.user);
    } catch (e) {
      localStorage.removeItem('token');
      navigate('/login');
    }
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    window.location.href = '/login';
  };

  const handleViewPrinter = (printer) => {
    setSelectedPrinter(printer);
    setActiveTab('printers');
  };

  if (!user) return null;

  return (
    <div className="dashboard-layout">
      {/* Sidebar */}
      <div className="sidebar">
        <div style={{ marginBottom: '2.5rem', padding: '0 0.5rem' }}>
          <h2 style={{
            fontSize: '1.4rem', fontWeight: '700',
            background: 'linear-gradient(135deg, #fff 0%, var(--accent-color) 100%)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
          }}>YayFarm</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginTop: '0.2rem' }}>Printer Dashboard</p>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', flex: 1 }}>
          {NAV_ITEMS.map(({ icon: Icon, label, key }) => (
            <button key={key}
              className={`nav-btn ${activeTab === key ? 'active' : ''}`}
              onClick={() => { setActiveTab(key); if (key !== 'printers') setSelectedPrinter(null); }}>
              <Icon size={18} />{label}
            </button>
          ))}
        </nav>

        <div style={{ borderTop: '1px solid var(--panel-border)', paddingTop: '1.5rem' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', marginBottom: '0.75rem', padding: '0 0.5rem' }}>
            Signed in as <span style={{ color: 'var(--text-primary)', fontWeight: 500 }}>admin</span>
          </p>
          <button className="nav-btn" onClick={handleLogout} style={{ color: 'var(--error-color)' }}>
            <LogOut size={18} />Log Out
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="main-content">
        {activeTab === 'overview' && (
          <>
            <div style={{ marginBottom: '2rem' }}>
              <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>Overview</h1>
              <p style={{ color: 'var(--text-secondary)', marginTop: '0.35rem' }}>At-a-glance status of your farm.</p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.25rem', marginBottom: '2rem' }}>
              {[
                { label: 'Total Printers', value: printerCount, icon: Printer },
                { label: 'Currently Printing', value: 0, icon: Activity },
                { label: 'Idle', value: printerCount, icon: Activity },
              ].map(({ label, value, icon: Icon }) => (
                <div key={label} className="glass-panel" style={{ padding: '1.5rem', display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                  <div style={{ padding: '0.75rem', background: 'rgba(0,210,255,0.1)', borderRadius: '10px' }}>
                    <Icon size={22} color="var(--accent-color)" />
                  </div>
                  <div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</p>
                    <p style={{ fontSize: '2rem', fontWeight: 700, marginTop: '0.1rem' }}>{value}</p>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ marginBottom: '2rem' }}>
              <div className="glass-panel" style={{ padding: '2rem' }}>
                <h3 style={{ marginBottom: '1rem' }}>Printer Status</h3>
                {printerCount === 0
                  ? <p style={{ color: 'var(--text-secondary)' }}>No printers configured. Head to <strong>Printers</strong> to add one.</p>
                  : <p style={{ color: 'var(--text-secondary)' }}>{printerCount} printer(s) registered. Live status available in the Printers tab.</p>}
              </div>
            </div>

            <div className="glass-panel" style={{ padding: '1.5rem' }}>
              <h3 style={{ marginBottom: '1rem' }}>System Logs</h3>
              <div className="console-box">
                {MOCK_LOGS.map((log, i) => (
                  <div key={i} className="log-entry">
                    <span className="log-time">[{log.time}]</span>
                    <span className={`log-${log.level}`}>[{log.level.toUpperCase()}]</span>{' '}{log.msg}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}

        {activeTab === 'printers' && !selectedPrinter && (
          <PrintersPage
            onPrinterCountChange={setPrinterCount}
            onViewPrinter={handleViewPrinter}
          />
        )}

        {activeTab === 'printers' && selectedPrinter && (
          <PrinterDetail
            printer={selectedPrinter}
            onBack={() => setSelectedPrinter(null)}
          />
        )}

        {activeTab === 'settings' && (
          <>
            <div style={{ marginBottom: '2rem' }}>
              <h1 style={{ fontSize: '1.75rem', fontWeight: 700 }}>Settings</h1>
              <p style={{ color: 'var(--text-secondary)', marginTop: '0.35rem' }}>Configure your YayFarm instance.</p>
            </div>
            <div className="glass-panel" style={{ padding: '2rem' }}>
              <p style={{ color: 'var(--text-secondary)' }}>Settings configuration coming soon.</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
