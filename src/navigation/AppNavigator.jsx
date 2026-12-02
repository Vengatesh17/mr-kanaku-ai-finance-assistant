import React from 'react';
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
import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import bgImage from '../assets/bg-mr-kanaku.png';
import reportsBgImage from '../assets/reports-bg.jpg';

export default function AppNavigator({ isAuthenticated, onLogin, onLogout }) {
  const location = useLocation();
  const isReportsPage = location.pathname === '/reports';

  return (
    <div className="app-layout-wrapper" style={{ position: 'relative', minHeight: '100vh', width: '100%' }}>
      {/* Global Fixed Background with Dynamic Route Support */}
      <div
        className="global-fixed-bg"
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          width: '100vw',
          height: '100vh',
          backgroundImage: isReportsPage
            ? `radial-gradient(ellipse at center, rgba(6, 8, 10, 0.05) 0%, rgba(6, 8, 10, 0.35) 100%), url(${reportsBgImage})`
            : `linear-gradient(to bottom, rgba(6, 8, 10, 0.18) 0%, rgba(6, 8, 10, 0.26) 50%, rgba(6, 8, 10, 0.38) 100%), radial-gradient(ellipse at 70% 35%, rgba(0, 0, 0, 0.04) 0%, rgba(6, 8, 10, 0.35) 85%), url(${bgImage})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center center',
          backgroundRepeat: 'no-repeat',
          zIndex: 0,
          pointerEvents: 'none',
          transform: 'translate3d(0, 0, 0)',
          willChange: 'transform',
          transition: 'background-image 0.3s ease'
        }}
      />

      {/* Fixed Full-Height Left Sidebar */}
      {isAuthenticated && <Sidebar />}

      {/* Main Content Area with left margin offsetting the fixed sidebar */}
      <div
        className={isAuthenticated ? "app-main-content-wrapper" : "flex flex-col flex-1 min-w-0 w-full"}
        style={{
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          minHeight: '100vh',
          flex: 1,
          position: 'relative',
          zIndex: 1,
          background: 'transparent'
        }}
      >
        {isAuthenticated && <Navbar onLogout={onLogout} />}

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
              element={isAuthenticated ? <Dashboard /> : <Navigate to="/login" />}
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
              element={isAuthenticated ? <Dashboard /> : <Navigate to="/login" />}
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
