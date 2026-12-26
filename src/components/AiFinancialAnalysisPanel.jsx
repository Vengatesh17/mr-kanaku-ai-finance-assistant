import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileBarChart2,
  Info,
  Loader2,
  PiggyBank,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingDown,
  Wallet
} from 'lucide-react';
import { analyzeFinancialHealth } from '../services/aiService';
import { reportService } from '../services/reportService';
import { formatCurrency } from '../utils/formatters';

const ANALYSIS_ACTIONS = [
  { id: 'health', label: 'Analyze My Financial Health', icon: ShieldCheck },
  { id: 'expenses', label: 'Review My Expenses', icon: TrendingDown },
  { id: 'savings', label: 'Improve My Savings', icon: PiggyBank },
  { id: 'budget', label: 'Review My Budget', icon: Wallet },
  { id: 'goals', label: 'Analyze My Financial Goals', icon: Target },
  { id: 'monthly_review', label: 'Generate Monthly Review', icon: FileBarChart2 }
];

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function AiFinancialAnalysisPanel() {
  const [searchParams] = useSearchParams();
  const now = new Date();

  const initMonth = Number(searchParams.get('month'));
  const initYear = Number(searchParams.get('year'));
  const initAnalysis = searchParams.get('analysis');
  const initAlertId = searchParams.get('alertId') || undefined;

  const [month, setMonth] = useState(
    Number.isInteger(initMonth) && initMonth >= 1 && initMonth <= 12 ? initMonth : now.getMonth() + 1
  );
  const [year, setYear] = useState(
    Number.isInteger(initYear) && initYear >= 2000 && initYear <= 2100 ? initYear : now.getFullYear()
  );
  const [activeType, setActiveType] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const abortRef = useRef(null);
  const seqRef = useRef(0);
  const autoTriggeredRef = useRef(false);

  const runAnalysis = useCallback(
    async (analysisType, alertId) => {
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const seq = ++seqRef.current;

      setActiveType(analysisType);
      setLoading(true);
      setError('');

      try {
        try {
          await reportService.syncClientData(controller.signal);
        } catch (e) {
          if (e?.name === 'AbortError') return;
        }

        const data = await analyzeFinancialHealth({
          analysisType,
          month,
          year,
          alertId,
          signal: controller.signal
        });

        if (seq !== seqRef.current || controller.signal.aborted) return;
        setResult(data);
      } catch (err) {
        if (err?.name === 'AbortError' || seq !== seqRef.current) return;
        setError(err?.message || 'Unable to run AI financial analysis.');
      } finally {
        if (seq === seqRef.current && !controller.signal.aborted) {
          setLoading(false);
        }
      }
    },
    [month, year]
  );

  useEffect(() => {
    if (autoTriggeredRef.current) return;
    if (
      initAnalysis &&
      ['health', 'expenses', 'savings', 'budget', 'goals', 'monthly_review', 'alert_explanation'].includes(initAnalysis)
    ) {
      autoTriggeredRef.current = true;
      runAnalysis(initAnalysis, initAlertId);
    }
  }, [initAnalysis, initAlertId, runAnalysis]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const currentYear = now.getFullYear();
  const years = [currentYear - 2, currentYear - 1, currentYear, currentYear + 1];

  return (
    <section className="ai-panel-card" aria-label="AI Financial Health Analysis">
      <div className="ai-panel-header">
        <div>
          <h3 className="ai-panel-title">
            <Sparkles size={17} />
            <span>Personalized Financial Health Analysis</span>
          </h3>
          <p className="ai-panel-sub">
            Only anonymized financial summaries are sent to Google Gemini on demand. Official scores are always calculated by the deterministic backend engine.
          </p>
        </div>

        <div className="fhr-controls">
          <select
            aria-label="Analysis month"
            className="fhr-select"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
          >
            {MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx + 1}>{name}</option>
            ))}
          </select>
          <select
            aria-label="Analysis year"
            className="fhr-select"
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
          >
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
      </div>

      {/* On-demand analysis action buttons */}
      <div className="ai-panel-actions">
        {ANALYSIS_ACTIONS.map((action) => {
          const Icon = action.icon;
          const isSelected = activeType === action.id;
          return (
            <button
              key={action.id}
              type="button"
              disabled={loading}
              className={`ai-action-chip ${isSelected ? 'is-active' : ''}`}
              onClick={() => runAnalysis(action.id)}
            >
              <Icon size={14} />
              <span>{action.label}</span>
            </button>
          );
        })}
      </div>

      {/* Loading state */}
      {loading && (
        <div className="ai-panel-status" role="status">
          <Loader2 size={16} className="reports-spin" />
          <span>Analyzing verified financial data for {MONTH_NAMES[month - 1]} {year}...</span>
        </div>
      )}

      {/* Error state */}
      {error && !loading && (
        <div className="fhr-error-inline" role="alert">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
            <AlertCircle size={15} /> {error}
          </span>
          {activeType && (
            <button type="button" className="fhr-retry-btn" onClick={() => runAnalysis(activeType, initAlertId)}>
              <RefreshCw size={13} /> Retry
            </button>
          )}
        </div>
      )}

      {/* Result view */}
      {result && !loading && (
        <div className="ai-result-body animate-fade-in">
          {/* Official deterministic score bar */}
          <div className="ai-score-strip">
            <div>
              <span className="fhr-meta-label">Official Backend Score ({MONTH_NAMES[result.period.month - 1]} {result.period.year})</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '3px' }}>
                <strong className="font-numeric" style={{ fontSize: '1.25rem', color: 'var(--text-primary)' }}>
                  {result.officialScore !== null ? `${result.officialScore} / 100` : '—'}
                </strong>
                <span className="fhs-badge tone-positive">{result.classification}</span>
                {result.isProvisional && <span className="fhs-provisional-pill">Provisional</span>}
                {result.cached && <span className="fhr-meta-pill">Cached</span>}
              </div>
            </div>
            <div className="ai-metrics-mini">
              <span>Income: <strong>{formatCurrency(result.verifiedMetrics.actualIncome)}</strong></span>
              <span>Expenses: <strong>{formatCurrency(result.verifiedMetrics.actualExpenses)}</strong></span>
              <span>Savings: <strong>{formatCurrency(result.verifiedMetrics.actualSavings)}</strong></span>
            </div>
          </div>

          {/* Graceful AI unavailable banner (preserves deterministic insights!) */}
          {!result.aiAvailable ? (
            <div className="fhr-missing-note" role="status">
              <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div style={{ flex: 1 }}>
                <strong>AI Service Unavailable:</strong> {result.message}
                {(result.deterministicInsights?.strengths?.length > 0 || result.deterministicInsights?.improvements?.length > 0) && (
                  <ul className="ai-bullet-list" style={{ marginTop: '8px' }}>
                    {(result.deterministicInsights.strengths || []).map((s) => (
                      <li key={s.id}><strong>Strength:</strong> {s.title} — {s.detail}</li>
                    ))}
                    {(result.deterministicInsights.improvements || []).map((i) => (
                      <li key={i.id}><strong>Improvement:</strong> {i.title} — {i.detail}</li>
                    ))}
                  </ul>
                )}
              </div>
              <button type="button" className="fhr-retry-btn" onClick={() => runAnalysis(activeType || 'health', initAlertId)}>
                <RefreshCw size={13} /> Retry
              </button>
            </div>
          ) : result.analysis ? (
            <>
              <div className="ai-explanation-box">
                <p style={{ margin: 0, fontWeight: 600, color: 'var(--text-primary)' }}>{result.analysis.summary}</p>
                {result.analysis.financialHealthExplanation && (
                  <p style={{ margin: '6px 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
                    {result.analysis.financialHealthExplanation}
                  </p>
                )}
              </div>

              <div className="fhr-insights-grid">
                <div className="ai-sub-box">
                  <div className="ai-sub-title"><CheckCircle2 size={14} /> Financial Strengths</div>
                  {result.analysis.strengths.length === 0 ? (
                    <p className="fhr-empty-inline">No strengths highlighted for this period.</p>
                  ) : (
                    <ul className="ai-bullet-list">
                      {result.analysis.strengths.map((s, idx) => <li key={idx}>{s}</li>)}
                    </ul>
                  )}
                </div>

                <div className="ai-sub-box">
                  <div className="ai-sub-title"><AlertTriangle size={14} /> Areas for Improvement</div>
                  {result.analysis.improvements.length === 0 ? (
                    <p className="fhr-empty-inline">No major issues highlighted.</p>
                  ) : (
                    <ul className="ai-bullet-list">
                      {result.analysis.improvements.map((item, idx) => <li key={idx}>{item}</li>)}
                    </ul>
                  )}
                </div>
              </div>

              {result.analysis.recommendedActions?.length > 0 && (
                <div className="ai-sub-box">
                  <div className="ai-sub-title"><Info size={14} /> Prioritized Action Plan</div>
                  <div className="ai-actions-list">
                    {result.analysis.recommendedActions.map((act, idx) => (
                      <div key={idx} className="ai-plan-row">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <strong style={{ fontSize: '0.86rem', color: 'var(--text-primary)' }}>{act.title}</strong>
                          <div style={{ display: 'flex', gap: '6px' }}>
                            <span className="fhr-meta-pill">{act.priority}</span>
                            {act.requiresApproval && (
                              <span className="fhs-provisional-pill">Approval Required</span>
                            )}
                          </div>
                        </div>
                        <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{act.explanation}</p>
                        {(act.evidence || act.estimatedImpact) && (
                          <div style={{ marginTop: '4px', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                            {act.evidence ? `Evidence: ${act.evidence}` : ''}
                            {act.evidence && act.estimatedImpact ? ' • ' : ''}
                            {act.estimatedImpact ? `Est. Impact: ${act.estimatedImpact}` : ''}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {result.analysis.missingInformation?.length > 0 && (
                <div className="fhr-missing-note">
                  <Info size={14} style={{ flexShrink: 0, marginTop: '2px' }} />
                  <span>Missing data affecting reliability: {result.analysis.missingInformation.join(' • ')}</span>
                </div>
              )}
            </>
          ) : null}

          <p className="ai-disclaimer-text">
            {result.analysis?.limitations || result.disclaimer}
          </p>
        </div>
      )}
    </section>
  );
}
