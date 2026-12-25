import React from 'react';
import { TrendingUp, Sparkles } from 'lucide-react';

export default function Investments() {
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
          <TrendingUp size={20} color="var(--gold-text)" />
        </div>
        <h2 style={{ margin: 0, fontSize: '1.8rem', color: 'var(--text-primary)' }}>Investments</h2>
      </div>
      <p style={{ margin: 0, color: 'var(--text-secondary)' }}>Personalized portfolio recommendations based on your finances.</p>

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
          <Sparkles size={26} color="var(--gold-text)" />
        </div>
        <h3 style={{ margin: '0 0 6px 0', fontSize: '1.2rem', color: 'var(--text-primary)' }}>AI Investment Ideas</h3>
        <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.92rem', maxWidth: '380px' }}>
          Personalized portfolio recommendations and asset allocation strategies are coming soon.
        </p>
      </div>
    </div>
  );
}
