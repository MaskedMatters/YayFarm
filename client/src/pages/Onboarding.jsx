import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Settings, User, Lock, Building } from 'lucide-react';

export default function Onboarding() {
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    organizationName: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/setup/initialize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.msg || 'Something went wrong');
      }

      // Success, reload app to fetch new setup status and go to login
      window.location.href = '/login';
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fullscreen-center">
      <div className="auth-container glass-panel">
        <div className="auth-header">
          <Settings size={48} color="var(--accent-color)" style={{ marginBottom: '1rem' }} />
          <h1>Welcome to YayFarm</h1>
          <p>Let's get your organization set up.</p>
        </div>

        {error && <div className="error-message">{error}</div>}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          <div className="form-group">
            <label>Organization Name</label>
            <div style={{ position: 'relative' }}>
              <Building size={18} style={{ position: 'absolute', top: '15px', left: '12px', color: 'var(--text-secondary)' }} />
              <input
                type="text"
                name="organizationName"
                placeholder="Acme 3D Printing"
                value={formData.organizationName}
                onChange={handleChange}
                style={{ paddingLeft: '2.5rem', width: '100%' }}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Admin Username</label>
            <div style={{ position: 'relative' }}>
              <User size={18} style={{ position: 'absolute', top: '15px', left: '12px', color: 'var(--text-secondary)' }} />
              <input
                type="text"
                name="username"
                placeholder="admin"
                value={formData.username}
                onChange={handleChange}
                style={{ paddingLeft: '2.5rem', width: '100%' }}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Admin Password</label>
            <div style={{ position: 'relative' }}>
              <Lock size={18} style={{ position: 'absolute', top: '15px', left: '12px', color: 'var(--text-secondary)' }} />
              <input
                type="password"
                name="password"
                placeholder="••••••••"
                value={formData.password}
                onChange={handleChange}
                style={{ paddingLeft: '2.5rem', width: '100%' }}
                required
              />
            </div>
          </div>

          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Setting up...' : 'Complete Setup'}
          </button>
        </form>
      </div>
    </div>
  );
}
