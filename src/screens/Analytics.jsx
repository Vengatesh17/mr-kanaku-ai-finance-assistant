import React from 'react';
import { useSearchParams } from 'react-router-dom';
import Dashboard from './Dashboard';
import FinancialHealthReport from '../components/FinancialHealthReport';

export default function Analytics() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'financial-health' ? 'financial-health' : 'overview';

  const now = new Date();
  const rawMonth = Number(searchParams.get('month'));
  const rawYear = Number(searchParams.get('year'));
  const month = Number.isInteger(rawMonth) && rawMonth >= 1 && rawMonth <= 12 ? rawMonth : now.getMonth() + 1;
  const year = Number.isInteger(rawYear) && rawYear >= 2000 && rawYear <= 2100 ? rawYear : now.getFullYear();

  const setTab = (tab) => {
    const next = new URLSearchParams(searchParams);
    if (tab === 'financial-health') {
      next.set('tab', 'financial-health');
      next.set('month', String(month));
      next.set('year', String(year));
    } else {
      next.delete('tab');
    }
    setSearchParams(next, { replace: true });
  };

  const handlePeriodChange = (nextMonth, nextYear) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', 'financial-health');
    next.set('month', String(nextMonth));
    next.set('year', String(nextYear));
    setSearchParams(next, { replace: true });
  };

  return (
    <div>
      {/* Dedicated Analytics tab bar (no new sidebar menu) */}
      <div className="container" style={{ paddingTop: '20px', paddingBottom: activeTab === 'financial-health' ? '0px' : '0px' }}>
        <div className="analytics-tabs" role="tablist" aria-label="Analytics sections">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'overview'}
            className={`analytics-tab-btn ${activeTab === 'overview' ? 'is-active' : ''}`}
            onClick={() => setTab('overview')}
          >
            Overview
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'financial-health'}
            className={`analytics-tab-btn ${activeTab === 'financial-health' ? 'is-active' : ''}`}
            onClick={() => setTab('financial-health')}
          >
            Financial Health Report
          </button>
        </div>
      </div>

      {activeTab === 'financial-health' ? (
        <div className="container page-container" style={{ paddingTop: '18px' }}>
          <FinancialHealthReport
            month={month}
            year={year}
            onPeriodChange={handlePeriodChange}
          />
        </div>
      ) : (
        <Dashboard />
      )}
    </div>
  );
}
