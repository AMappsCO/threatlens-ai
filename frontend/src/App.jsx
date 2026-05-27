import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import Dashboard from './pages/Dashboard';
import AIChat from './pages/AIChat';
import LogAnalyzer from './pages/LogAnalyzer';
import ThreatScanner from './pages/ThreatScanner';

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        {/* Redirect to dashboard if already logged in */}
        <Route
          path="/login"
          element={
            localStorage.getItem('tl_token')
              ? <Navigate to="/dashboard" replace />
              : <LoginPage />
          }
        />
        {/* All protected routes wrapped in ProtectedRoute + Layout */}
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/chat" element={<AIChat />} />
          <Route path="/logs" element={<LogAnalyzer />} />
          <Route path="/scanner" element={<ThreatScanner />} />
        </Route>
      </Routes>
    </Router>
  );
}

export default App;
