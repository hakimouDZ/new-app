import {
  AlertTriangle,
  Clock,
  Lock,
  MapPin,
  Plus,
  ShieldAlert,
  Unlock,
  ArrowUpRight,
  CheckCircle2,
} from 'lucide-react';
import { formatMinutes, getCopy } from '../i18n';
import type {
  AppRule,
  ChildDevice,
  GeofenceZone,
  LanguageCode,
  SafetyAlert,
} from '../types';

interface OverviewPanelProps {
  lang: LanguageCode;
  child: ChildDevice;
  appRules: AppRule[];
  geofences: GeofenceZone[];
  alerts: SafetyAlert[];
  onToggleLock: () => void;
  onAddBonusTime: () => void;
  onNavigateTab: (tab: 'overview' | 'live' | 'location' | 'apps' | 'alerts') => void;
}

const HOURLY_BINS = [
  { hour: '08h', mins: 10 },
  { hour: '10h', mins: 14 },
  { hour: '12h', mins: 22 },
  { hour: '14h', mins: 18 },
  { hour: '16h', mins: 32 },
  { hour: '18h', mins: 16 },
  { hour: '20h', mins: 6 },
];

export function OverviewPanel({
  lang,
  child,
  appRules,
  geofences,
  alerts,
  onToggleLock,
  onAddBonusTime,
  onNavigateTab,
}: OverviewPanelProps) {
  const t = getCopy(lang);
  const remainingMinutes = Math.max(0, child.dailyLimitMinutes - child.usedMinutesToday);
  const openAlerts = alerts.filter((a) => !a.resolved);
  const maxBin = Math.max(...HOURLY_BINS.map((b) => b.mins), 30);
  const progressPct = Math.min(100, Math.round((child.usedMinutesToday / Math.max(1, child.dailyLimitMinutes)) * 100));

  return (
    <div className="space-y-6">
      {/* 4-column KPI strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{t.usedToday}</span>
            <Clock className="w-4 h-4 text-slate-400" />
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {formatMinutes(child.usedMinutesToday, lang)}
          </div>
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all ${
                progressPct >= 90 ? 'bg-amber-600' : 'bg-teal-700'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            {t.remaining}: {formatMinutes(remainingMinutes, lang)} / {formatMinutes(child.dailyLimitMinutes, lang)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{t.deviceStatus}</span>
            {child.isLocked ? (
              <Lock className="w-4 h-4 text-rose-600" />
            ) : (
              <Unlock className="w-4 h-4 text-emerald-600" />
            )}
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`font-display text-2xl font-bold ${
                child.isLocked ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {child.isLocked ? t.locked : t.active}
            </span>
          </div>
          <p className="text-xs text-slate-500 truncate">
            {child.activeApp || 'Home Screen'} · {child.batteryPercent}% {t.battery}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{t.safeZones}</span>
            <MapPin className="w-4 h-4 text-slate-400" />
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {geofences.length}
          </div>
          <p className="text-xs text-slate-500 truncate">
            {child.currentZone || child.locationLabel}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>{t.alertsOpen}</span>
            <ShieldAlert
              className={`w-4 h-4 ${openAlerts.length > 0 ? 'text-amber-600' : 'text-slate-400'}`}
            />
          </div>
          <div className="font-display text-2xl font-bold text-slate-900 tabular-nums">
            {openAlerts.length}
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('alerts')}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
          >
            <span>{t.viewAllAlerts}</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Actions Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={child.avatarUrl || '/src/assets/images/avatar_child_layla_1797276440299.jpg'}
            alt={child.name}
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
          />
          <div className="min-w-0">
            <h2 className="font-display text-base font-semibold text-slate-900 truncate">
              {child.name} · {child.deviceName}
            </h2>
            <p className="text-xs text-slate-500 truncate tabular-nums">
              {child.activeApp} · {child.locationLabel} · Code {child.pairingCode}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onAddBonusTime}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.addBonusTime}
          </button>
          <button
            type="button"
            onClick={onToggleLock}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              child.isLocked
                ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                : 'bg-rose-700 hover:bg-rose-800 text-white'
            }`}
          >
            {child.isLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            {child.isLocked ? t.unlockDevice : t.lockDevice}
          </button>
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Hourly Activity + Top Apps */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-slate-900">
              {t.hourlyActivity}
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">
              {formatMinutes(child.usedMinutesToday, lang)}
            </span>
          </div>

          <div className="h-44 flex items-end gap-3 pt-4 border-b border-slate-200 pb-3">
            {HOURLY_BINS.map((bin) => {
              const heightPct = Math.max(8, Math.round((bin.mins / maxBin) * 100));
              return (
                <div key={bin.hour} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                    {bin.mins}m
                  </span>
                  <div
                    className="w-full max-w-[36px] bg-teal-700/85 rounded-t-md transition-all"
                    style={{ height: `${heightPct}%` }}
                  />
                  <span className="text-xs text-slate-500 tabular-nums">{bin.hour}</span>
                </div>
              );
            })}
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-display text-sm font-semibold text-slate-900">
                {t.topAppsToday}
              </h4>
              <button
                type="button"
                onClick={() => onNavigateTab('apps')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                {t.navAppsTime}
              </button>
            </div>
            <div className="divide-y divide-slate-200">
              {appRules.slice(0, 4).map((app) => (
                <div key={app.id} className="py-2.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">{app.appName}</div>
                    <div className="text-xs text-slate-500">
                      {app.category} ·{' '}
                      <span
                        className={
                          app.status === 'blocked'
                            ? 'text-rose-700 font-medium'
                            : app.status === 'limited'
                              ? 'text-amber-700 font-medium'
                              : 'text-emerald-700 font-medium'
                        }
                      >
                        {app.status === 'blocked'
                          ? t.statusBlocked
                          : app.status === 'limited'
                            ? t.statusLimited
                            : t.statusAllowed}
                      </span>
                    </div>
                  </div>
                  <div className="text-sm font-mono text-slate-700 tabular-nums shrink-0">
                    {formatMinutes(app.usedMinutesToday, lang)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Recent Safety Events */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {t.recentAlerts}
              </h3>
              <button
                type="button"
                onClick={() => onNavigateTab('alerts')}
                className="text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                {t.viewAllAlerts}
              </button>
            </div>

            {alerts.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <p className="text-sm text-slate-600">No safety events logged yet.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {alerts.slice(0, 5).map((alert) => (
                  <div key={alert.id} className="py-3 flex items-start gap-3">
                    <AlertTriangle
                      className={`w-4 h-4 mt-0.5 shrink-0 ${
                        alert.severity === 'critical'
                          ? 'text-rose-600'
                          : alert.severity === 'warning'
                            ? 'text-amber-600'
                            : 'text-slate-400'
                      }`}
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-sm font-medium text-slate-900">{alert.title}</div>
                      <p className="text-xs text-slate-500">{alert.detail}</p>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        {alert.severity} · {alert.resolved ? t.resolved : 'Open'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
