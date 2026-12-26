import React, { useState, useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import IntroScreen from '../screens/IntroScreen';
import Login from '../screens/Login';
import Register from '../screens/Register';
import Dashboard from '../screens/Dashboard';
import Transactions from '../screens/Transactions';
import Stocks from '../screens/Stocks';
import Chatbot from '../screens/Chatbot';
import Investments from '../screens/Investments';
import LoanGuide from '../screens/LoanGuide';
import BudgetPlanner from '../screens/BudgetPlanner';
import Goals from '../screens/Goals';
import Reports from '../screens/Reports';
import Analytics from '../screens/Analytics';
import Settings from '../screens/Settings';
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import bgImage from '../assets/bg-mr-kanaku.png';

export default function AppNavigator({ isAuthenticated, onLogin, onLogout }) {
  const location = useLocation();
  const isPublicRoute = ['/', '/login', '/register'].includes(location.pathname);
  const showAppShell = isAuthenticated && !isPublicRoute;
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileMenuOpen]);

  return (
    <div className="app-layout-wrapper app-shell-root">
      {/* Subtle Background Layer (5–6% texture opacity over theme background) */}
      <div className="global-fixed-bg" aria-hidden="true">
        <div
          className="global-fixed-bg-img"
          style={{ backgroundImage: `url(${bgImage})` }}
        />
      </div>

      {/* Fixed Left Sidebar (Desktop) & Slide-Out Drawer (Mobile) */}
      {showAppShell && (
        <Sidebar
          isMobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Main Content Area */}
      <div
        className={showAppShell ? 'app-main-content-wrapper' : 'flex flex-col'}
        style={{
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          minHeight: '100vh',
          flex: 1,
          width: showAppShell ? undefined : '100%',
          position: 'relative',
          zIndex: 1,
          background: 'transparent'
        }}
      >
        {showAppShell && (
          <Navbar
            onLogout={onLogout}
            onToggleMobileMenu={() => setMobileMenuOpen((open) => !open)}
            isMobileMenuOpen={mobileMenuOpen}
          />
        )}

        <main style={{
          flex: 1,
          minWidth: 0,
          width: '100%',
          overflowX: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}>
          <Routes>
            {/* Intro / Welcome Landing Page */}
            <Route path="/" element={<IntroScreen />} />

            {/* Auth Routes */}
            <Route
              path="/login"
              element={!isAuthenticated ? <Login onLogin={onLogin} /> : <Navigate to="/dashboard" />}
            />
            <Route
              path="/register"
              element={!isAuthenticated ? <Register onLogin={onLogin} /> : <Navigate to="/dashboard" />}
            />

            {/* Protected App Routes */}
            <Route
              path="/dashboard"
              element={isAuthenticated ? <Dashboard /> : <Navigate to="/login" />}
            />
            <Route
              path="/transactions"
              element={isAuthenticated ? <Transactions /> : <Navigate to="/login" />}
            />
            <Route
              path="/budgets"
              element={isAuthenticated ? <BudgetPlanner /> : <Navigate to="/login" />}
            />
            <Route
              path="/budget-planner"
              element={isAuthenticated ? <BudgetPlanner /> : <Navigate to="/login" />}
            />
            <Route
              path="/goals"
              element={isAuthenticated ? <Goals /> : <Navigate to="/login" />}
            />
            <Route
              path="/reports"
              element={isAuthenticated ? <Reports /> : <Navigate to="/login" />}
            />
            <Route
              path="/analytics"
              element={isAuthenticated ? <Analytics /> : <Navigate to="/login" />}
            />
            <Route
              path="/stocks"
              element={isAuthenticated ? <Stocks /> : <Navigate to="/login" />}
            />
            <Route
              path="/chatbot"
              element={isAuthenticated ? <Chatbot /> : <Navigate to="/login" />}
            />
            <Route
              path="/investments"
              element={isAuthenticated ? <Investments /> : <Navigate to="/login" />}
            />
            <Route
              path="/loan-guide"
              element={isAuthenticated ? <LoanGuide /> : <Navigate to="/login" />}
            />
            <Route
              path="/settings"
              element={isAuthenticated ? <Settings onLogout={onLogout} /> : <Navigate to="/login" />}
            />
            <Route
              path="/profile"
              element={isAuthenticated ? <Dashboard /> : <Navigate to="/login" />}
            />
            <Route
              path="/help"
              element={isAuthenticated ? <LoanGuide /> : <Navigate to="/login" />}
            />

            {/* Catch-all fallback */}
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
