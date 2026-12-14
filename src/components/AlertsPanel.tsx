import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Search, ShieldAlert } from 'lucide-react';
import { getCopy } from '../i18n';
import type { AlertSeverity, LanguageCode, SafetyAlert } from '../types';

interface AlertsPanelProps {
  lang: LanguageCode;
  alerts: SafetyAlert[];
  onResolveAlert: (alertId: string) => Promise<void>;
}

export function AlertsPanel({ lang, alerts, onResolveAlert }: AlertsPanelProps) {
  const t = getCopy(lang);
  const [severityFilter, setSeverityFilter] = useState<'all' | AlertSeverity>('all');
  const [search, setSearch] = useState('');

  const filtered = alerts.filter((alert) => {
    const matchesSeverity = severityFilter === 'all' || alert.severity === severityFilter;
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      alert.title.toLowerCase().includes(q) ||
      alert.detail.toLowerCase().includes(q) ||
      alert.appName.toLowerCase().includes(q);
    return matchesSeverity && matchesSearch;
  });

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="w-5 h-5 text-teal-700" />
          <h2 className="font-display text-base font-semibold text-slate-900">
            {t.alertsAndSocial}
          </h2>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['all', 'critical', 'warning', 'info'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setSeverityFilter(tab)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                severityFilter === tab
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'all'
                ? t.filterAll
                : tab === 'critical'
                  ? t.filterCritical
                  : tab === 'warning'
                    ? t.filterWarning
                    : t.filterInfo}
            </button>
          ))}
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search alerts or apps..."
          className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 text-center space-y-2">
          <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
          <p className="text-sm text-slate-600">No alerts matching this filter.</p>
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {filtered.map((alert) => (
            <div
              key={alert.id}
              className="py-4 flex flex-wrap items-start justify-between gap-4"
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <AlertTriangle
                  className={`w-4 h-4 mt-1 shrink-0 ${
                    alert.severity === 'critical'
                      ? 'text-rose-600'
                      : alert.severity === 'warning'
                        ? 'text-amber-600'
                        : 'text-slate-400'
                  }`}
                />
                <div className="min-w-0 space-y-1">
                  <div className="text-sm font-semibold text-slate-900">{alert.title}</div>
                  <p className="text-sm text-slate-600">{alert.detail}</p>
                  <div className="text-xs text-slate-500 tabular-nums">
                    {alert.severity.toUpperCase()} · {alert.type.replace('_', ' ')}
                    {alert.appName ? ` · ${alert.appName}` : ''}
                  </div>
                </div>
              </div>

              <div className="shrink-0">
                {alert.resolved ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {t.resolved}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onResolveAlert(alert.id)}
                    className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    {t.markResolved}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
