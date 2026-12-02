import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  BarChart3,
  CheckCircle2,
  FileText,
  Sparkles,
  Download,
  Calendar,
  Layers,
  ArrowRight
} from 'lucide-react';
import reportsBgImage from '../assets/reports-bg.jpg';

export default function Reports() {
  const navigate = useNavigate();
  const [notified, setNotified] = useState(false);

  return (
    <div
      className="reports-page-wrapper animate-fade-in"
      style={{
        flex: 1,
        minHeight: 'calc(100vh - 75px)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '24px 32px 32px',
        boxSizing: 'border-box',
        position: 'relative'
      }}
    >
      {/* Top Navigation Bar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          width: '100%',
          flexWrap: 'wrap',
          gap: '12px'
        }}
      >
        <button
          onClick={() => navigate('/dashboard')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '9px 18px',
            borderRadius: '12px',
            background: 'rgba(15, 17, 23, 0.75)',
            border: '1px solid rgba(223, 167, 82, 0.28)',
            color: '#E5E7EB',
            fontSize: '13.5px',
            fontWeight: '600',
            cursor: 'pointer',
            backdropFilter: 'blur(12px)',
            transition: 'all 0.2s ease'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'rgba(223, 167, 82, 0.16)';
            e.currentTarget.style.borderColor = 'rgba(223, 167, 82, 0.55)';
            e.currentTarget.style.color = '#F3BA63';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'rgba(15, 17, 23, 0.75)';
            e.currentTarget.style.borderColor = 'rgba(223, 167, 82, 0.28)';
            e.currentTarget.style.color = '#E5E7EB';
          }}
        >
          <ArrowLeft size={16} />
          <span>Back to Dashboard</span>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            onClick={() => navigate('/analytics')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '9px 18px',
              borderRadius: '12px',
              background: 'rgba(15, 17, 23, 0.75)',
              border: '1px solid rgba(223, 167, 82, 0.28)',
              color: '#E5E7EB',
              fontSize: '13.5px',
              fontWeight: '600',
              cursor: 'pointer',
              backdropFilter: 'blur(12px)',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(223, 167, 82, 0.16)';
              e.currentTarget.style.borderColor = 'rgba(223, 167, 82, 0.55)';
              e.currentTarget.style.color = '#F3BA63';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(15, 17, 23, 0.75)';
              e.currentTarget.style.borderColor = 'rgba(223, 167, 82, 0.28)';
              e.currentTarget.style.color = '#E5E7EB';
            }}
          >
            <BarChart3 size={16} color="var(--primary-gold)" />
            <span>View Analytics</span>
          </button>
        </div>
      </div>

      {/* Center Spacer allowing the artwork and coming-soon banner to take center stage */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '260px'
        }}
      />

      {/* Bottom Floating Interactive Area */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '16px',
          width: '100%',
          maxWidth: '780px',
          margin: '0 auto'
        }}
      >
        {/* Planned Features Quick Pills */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            flexWrap: 'wrap'
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '20px',
              background: 'rgba(11, 13, 18, 0.8)',
              border: '1px solid rgba(223, 167, 82, 0.2)',
              fontSize: '12.5px',
              color: 'var(--text-secondary)',
              backdropFilter: 'blur(8px)'
            }}
          >
            <FileText size={13} color="var(--primary-gold)" />
            <span>Monthly P&L Statements</span>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '20px',
              background: 'rgba(11, 13, 18, 0.8)',
              border: '1px solid rgba(223, 167, 82, 0.2)',
              fontSize: '12.5px',
              color: 'var(--text-secondary)',
              backdropFilter: 'blur(8px)'
            }}
          >
            <Download size={13} color="var(--primary-gold)" />
            <span>PDF & Excel Export</span>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 14px',
              borderRadius: '20px',
              background: 'rgba(11, 13, 18, 0.8)',
              border: '1px solid rgba(223, 167, 82, 0.2)',
              fontSize: '12.5px',
              color: 'var(--text-secondary)',
              backdropFilter: 'blur(8px)'
            }}
          >
            <Sparkles size={13} color="var(--primary-gold)" />
            <span>AI Spending Insights</span>
          </div>
        </div>

        {/* Notify Me Button */}
        <button
          onClick={() => setNotified(!notified)}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '9px',
            padding: '12px 28px',
            borderRadius: '9999px',
            background: notified
              ? 'rgba(16, 185, 129, 0.18)'
              : 'linear-gradient(135deg, rgba(223, 167, 82, 0.24) 0%, rgba(212, 157, 79, 0.35) 100%)',
            border: notified ? '1px solid #10B981' : '1px solid rgba(223, 167, 82, 0.5)',
            color: notified ? '#34D399' : '#F6C368',
            fontSize: '14px',
            fontWeight: '600',
            cursor: 'pointer',
            backdropFilter: 'blur(12px)',
            boxShadow: '0 8px 30px rgba(0, 0, 0, 0.5)',
            transition: 'all 0.25s ease'
          }}
          onMouseEnter={(e) => {
            if (!notified) {
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(223, 167, 82, 0.35) 0%, rgba(212, 157, 79, 0.45) 100%)';
              e.currentTarget.style.borderColor = 'rgba(223, 167, 82, 0.8)';
            }
          }}
          onMouseLeave={(e) => {
            if (!notified) {
              e.currentTarget.style.background = 'linear-gradient(135deg, rgba(223, 167, 82, 0.24) 0%, rgba(212, 157, 79, 0.35) 100%)';
              e.currentTarget.style.borderColor = 'rgba(223, 167, 82, 0.5)';
            }
          }}
        >
          {notified ? (
            <>
              <CheckCircle2 size={17} />
              <span>You're on the list! We'll notify you for Phase 2</span>
            </>
          ) : (
            <>
              <Bell size={17} />
              <span>Notify Me When Phase 2 Launches</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
