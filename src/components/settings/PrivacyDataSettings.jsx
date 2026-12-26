import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileText, Lock, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { transactionService } from '../../services/transactionService';
import { budgetService } from '../../services/budgetService';
import { goalService } from '../../services/goalService';
import { SettingsCard, SettingsRow } from './SettingsUI';

export default function PrivacyDataSettings() {
  const [exported, setExported] = useState(false);

  const handleExportJson = () => {
    try {
      const userId = transactionService.getCurrentUserId();
      const payload = {
        exportedAt: new Date().toISOString(),
        app: 'MR Kanaku AI Finance Assistant',
        transactions: transactionService.getTransactions(userId) || [],
        budgets: budgetService.getAllBudgets(userId) || {},
        goals: goalService.getGoals(userId) || []
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `mr-kanaku-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setExported(true);
      setTimeout(() => setExported(false), 3000);
    } catch (err) {
      console.error('Export failed:', err);
    }
  };

  return (
    <div className="st-section-stack">
      <SettingsCard
        title="Financial Data Privacy"
        description="How your personal financial records are protected in MR Kanaku."
      >
        <SettingsRow
          icon={ShieldCheck}
          title="Strict User-Level Isolation"
          description="All financial records, reports, and alerts are scoped exclusively to your verified account."
          control={<span className="st-status-pill is-positive">Active</span>}
        />
        <SettingsRow
          icon={Lock}
          title="Zero Credential Sharing with AI"
          description="Passwords, tokens, API keys, emails, and raw transaction descriptions are never sent to Gemini AI."
          control={<span className="st-status-pill is-positive">Protected</span>}
        />
      </SettingsCard>

      <SettingsCard
        title="Data Export"
        description="Download a copy of your recorded financial data anytime."
      >
        <SettingsRow
          icon={Download}
          title="Export Financial Backup (JSON)"
          description="Includes your recorded transactions, monthly budgets, and financial goals."
          control={
            <button type="button" className="st-btn-secondary" onClick={handleExportJson}>
              {exported ? <CheckCircle2 size={14} /> : <Download size={14} />}
              <span>{exported ? 'Downloaded' : 'Export JSON'}</span>
            </button>
          }
        />
        <SettingsRow
          icon={FileText}
          title="PDF & CSV Financial Reports"
          description="Export filtered monthly reports and category breakdowns from the Reports module."
          control={
            <Link to="/reports" className="st-btn-secondary" style={{ textDecoration: 'none' }}>
              Open Reports
            </Link>
          }
        />
      </SettingsCard>
    </div>
  );
}
