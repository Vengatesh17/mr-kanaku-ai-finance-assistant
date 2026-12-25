import React from 'react';
import { HelpCircle, ShieldCheck } from 'lucide-react';

export default function LoanGuide() {
  return (
    <div className="container page-container animate-fade-in">
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
        <div style={{
          width: '38px',
          height: '38px',
          borderRadius: '10px',
          background: 'var(--gold-soft)',
          border: '1px solid var(--gold-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}>
          <HelpCircle size={20} color="var(--gold-text)" />
        </div>
        <h2 style={{ margin: 0, fontSize: '1.8rem', color: 'var(--text-primary)' }}>Loan Approval Guide</h2>
      </div>
      <p style={{ margin: 0, color: 'var(--text-secondary)' }}>Assess your loan eligibility and get AI-powered tips.</p>

      <div className="glass glass-card" style={{ marginTop: '24px', padding: '48px 24px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{
          width: '56px',
          height: '56px',
          borderRadius: '16px',
          background: 'var(--gold-soft)',
          border: '1px solid var(--gold-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '16px'
        }}>
          <ShieldCheck size={26} color="var(--gold-text)" />
        </div>
        <h3 style={{ margin: '0 0 6px 0', fontSize: '1.2rem', color: 'var(--text-primary)' }}>Interactive Loan Guide</h3>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem', maxWidth: '380px' }}>
          Interactive loan readiness assessments, debt-to-income tools, and approval tips are coming soon.
        </p>
      </div>
    </div>
  );
}
