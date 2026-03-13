import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Onboarding from './pages/Onboarding';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';

function App() {
  const [setupComplete, setSetupComplete] = useState(null);

  useEffect(() => {
    // Check if initial setup is complete
    const checkSetup = async () => {
      try {
        const res = await fetch('/api/setup/status');
        const data = await res.json();
        setSetupComplete(data.setupComplete);
      } catch (err) {
        console.error("Failed to fetch setup status", err);
        setSetupComplete(false); // Default to forcing setup if server unreachable, or true? false is safer.
      }
    };
    checkSetup();
  }, []);

  if (setupComplete === null) {
    return (
      <div className="fullscreen-center">
        <div className="glass-panel" style={{ padding: '2rem' }}>
          <h2>Initializing...</h2>
        </div>
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        {/* If setup is NOT complete, force everything to /onboarding */}
        <Route 
          path="/" 
          element={
            !setupComplete ? <Navigate to="/onboarding" /> : <Navigate to="/dashboard" />
          } 
        />
        
        <Route 
          path="/onboarding" 
          element={
            !setupComplete ? <Onboarding /> : <Navigate to="/login" />
          } 
        />

        <Route 
          path="/login" 
          element={
            setupComplete ? <Login /> : <Navigate to="/onboarding" />
          } 
        />

        <Route 
          path="/dashboard" 
          element={
            setupComplete ? <Dashboard /> : <Navigate to="/onboarding" />
          } 
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Router>
  );
}

export default App;
