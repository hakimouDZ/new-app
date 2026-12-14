import { useState } from 'react';
import { CalendarClock, Globe, Lock, Plus, Search, ShieldCheck, Trash2, Unlock } from 'lucide-react';
import { formatMinutes, getCopy } from '../i18n';
import type {
  AppRule,
  AppRuleStatus,
  ChildDevice,
  DowntimeSchedule,
  LanguageCode,
  ScheduleMode,
} from '../types';

interface AppsAndTimePanelProps {
  lang: LanguageCode;
  child: ChildDevice;
  appRules: AppRule[];
  schedules: DowntimeSchedule[];
  onUpdateDailyLimit: (minutes: number) => Promise<void>;
  onToggleLock: () => Promise<void>;
  onUpdateAppRule: (ruleId: string, status: AppRuleStatus, limitMinutes: number) => Promise<void>;
  onCreateSchedule: (input: {
    title: string;
    startTime: string;
    endTime: string;
    days: string[];
    mode: ScheduleMode;
  }) => Promise<void>;
  onToggleSchedule: (scheduleId: string, enabled: boolean) => Promise<void>;
  onDeleteSchedule: (scheduleId: string) => Promise<void>;
  onUpdateWebFilters: (categories: string[], domains: string[]) => Promise<void>;
}

const WEB_CATEGORIES = [
  { id: 'adult', label: 'Adult & Explicit Content' },
  { id: 'gambling', label: 'Gambling & Betting' },
  { id: 'violence', label: 'Violence & Weapons' },
  { id: 'social_unverified', label: 'Unverified Social Chat' },
  { id: 'gaming_portals', label: 'Browser Game Portals' },
];

export function AppsAndTimePanel({
  lang,
  child,
  appRules,
  schedules,
  onUpdateDailyLimit,
  onToggleLock,
  onUpdateAppRule,
  onCreateSchedule,
  onToggleSchedule,
  onDeleteSchedule,
  onUpdateWebFilters,
}: AppsAndTimePanelProps) {
  const t = getCopy(lang);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AppRuleStatus>('all');
  const [newSchedTitle, setNewSchedTitle] = useState('');
  const [newSchedStart, setNewSchedStart] = useState('21:00');
  const [newSchedEnd, setNewSchedEnd] = useState('07:00');
  const [newSchedMode, setNewSchedMode] = useState<ScheduleMode>('bedtime');
  const [domainInput, setDomainInput] = useState('');

  const filteredApps = appRules.filter((app) => {
    const matchesSearch = app.appName.toLowerCase().includes(search.toLowerCase());
    const matchesFilter = statusFilter === 'all' || app.status === statusFilter;
    return matchesSearch && matchesFilter;
  });

  const handleAddSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSchedTitle.trim()) return;
    await onCreateSchedule({
      title: newSchedTitle.trim(),
      startTime: newSchedStart,
      endTime: newSchedEnd,
      days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'],
      mode: newSchedMode,
    });
    setNewSchedTitle('');
  };

  const handleToggleWebCat = async (catId: string) => {
    const current = child.webFilterCategories || [];
    const next = current.includes(catId)
      ? current.filter((c) => c !== catId)
      : [...current, catId];
    await onUpdateWebFilters(next, child.blockedDomains || []);
  };

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = domainInput.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    if (!cleaned) return;
    const current = child.blockedDomains || [];
    if (!current.includes(cleaned)) {
      await onUpdateWebFilters(child.webFilterCategories || [], [...current, cleaned]);
    }
    setDomainInput('');
  };

  const handleRemoveDomain = async (domain: string) => {
    const next = (child.blockedDomains || []).filter((d) => d !== domain);
    await onUpdateWebFilters(child.webFilterCategories || [], next);
  };

  return (
    <div className="space-y-6">
      {/* Daily Allowance & Schedules */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              {t.dailyAllowance}
            </h2>
            <button
              type="button"
              onClick={onToggleLock}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                child.isLocked
                  ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                  : 'bg-rose-700 hover:bg-rose-800 text-white'
              }`}
            >
              {child.isLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              {child.isLocked ? t.unlockDevice : t.lockDevice}
            </button>
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between">
              <span className="font-display text-2xl font-bold text-slate-900 tabular-nums">
                {formatMinutes(child.dailyLimitMinutes, lang)}
              </span>
              <span className="text-xs text-slate-500 tabular-nums">
                {t.usedToday}: {formatMinutes(child.usedMinutesToday, lang)}
              </span>
            </div>
            <input
              type="range"
              min={30}
              max={480}
              step={15}
              value={child.dailyLimitMinutes}
              onChange={(e) => onUpdateDailyLimit(Number(e.target.value))}
              className="w-full accent-teal-700 cursor-pointer"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {[60, 120, 180, 240, 360].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onUpdateDailyLimit(preset)}
                  className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors tabular-nums ${
                    child.dailyLimitMinutes === preset
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {formatMinutes(preset, lang)}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-teal-700" />
              <h3 className="font-display text-sm font-semibold text-slate-900">
                {t.downtimeSchedules}
              </h3>
            </div>

            <div className="divide-y divide-slate-200">
              {schedules.map((sched) => (
                <div key={sched.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">{sched.title}</div>
                    <div className="text-xs font-mono text-slate-500 tabular-nums">
                      {sched.startTime} - {sched.endTime} · {sched.days.join(', ')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleSchedule(sched.id, !sched.enabled)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors ${
                        sched.enabled
                          ? 'bg-teal-50 text-teal-800 border-teal-200'
                          : 'bg-slate-100 text-slate-500 border-slate-200'
                      }`}
                    >
                      {sched.enabled ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteSchedule(sched.id)}
                      aria-label={`Delete ${sched.title}`}
                      className="p-1 text-slate-400 hover:text-rose-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddSchedule} className="pt-2 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  maxLength={50}
                  value={newSchedTitle}
                  onChange={(e) => setNewSchedTitle(e.target.value)}
                  placeholder={t.scheduleTitle}
                  className="col-span-2 px-3 py-1.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <input
                  type="time"
                  value={newSchedStart}
                  onChange={(e) => setNewSchedStart(e.target.value)}
                  className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg tabular-nums"
                />
                <input
                  type="time"
                  value={newSchedEnd}
                  onChange={(e) => setNewSchedEnd(e.target.value)}
                  className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-lg tabular-nums"
                />
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={newSchedMode}
                  onChange={(e) => setNewSchedMode(e.target.value as ScheduleMode)}
                  className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="bedtime">Bedtime</option>
                  <option value="school">School</option>
                  <option value="homework">Homework</option>
                  <option value="custom">Custom</option>
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t.addSchedule}
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* App Blocker Table */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-slate-900">
              {t.appRulesTitle}
            </h2>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'allowed', 'limited', 'blocked'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    statusFilter === tab
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'all'
                    ? t.filterAll
                    : tab === 'allowed'
                      ? t.statusAllowed
                      : tab === 'limited'
                        ? t.statusLimited
                        : t.statusBlocked}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.searchApps}
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="divide-y divide-slate-200">
            {filteredApps.length === 0 ? (
              <p className="py-8 text-sm text-center text-slate-500">
                No matching applications found.
              </p>
            ) : (
              filteredApps.map((app) => (
                <div
                  key={app.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900">{app.appName}</div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {app.category} · Used {formatMinutes(app.usedMinutesToday, lang)}
                      {app.status === 'limited' ? ` / Cap ${formatMinutes(app.dailyLimitMinutes, lang)}` : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {app.status === 'limited' && (
                      <select
                        value={app.dailyLimitMinutes}
                        onChange={(e) =>
                          onUpdateAppRule(app.id, 'limited', Number(e.target.value))
                        }
                        className="px-2 py-1 text-xs font-mono border border-slate-200 rounded-md bg-white tabular-nums"
                      >
                        {[15, 30, 45, 60, 90, 120].map((m) => (
                          <option key={m} value={m}>
                            {m}m
                          </option>
                        ))}
                      </select>
                    )}

                    <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                      {(['allowed', 'limited', 'blocked'] as const).map((nextStatus) => (
                        <button
                          key={nextStatus}
                          type="button"
                          onClick={() =>
                            onUpdateAppRule(
                              app.id,
                              nextStatus,
                              nextStatus === 'blocked'
                                ? 0
                                : app.dailyLimitMinutes || 45
                            )
                          }
                          className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                            app.status === nextStatus
                              ? nextStatus === 'blocked'
                                ? 'bg-rose-700 text-white'
                                : nextStatus === 'limited'
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-teal-700 text-white'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {nextStatus === 'allowed'
                            ? t.statusAllowed
                            : nextStatus === 'limited'
                              ? t.statusLimited
                              : t.statusBlocked}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Web Content Filtering */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 space-y-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-teal-700" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              {t.webFiltering}
            </h2>
          </div>
          <div className="divide-y divide-slate-200">
            {WEB_CATEGORIES.map((cat) => {
              const active = (child.webFilterCategories || []).includes(cat.id);
              return (
                <label
                  key={cat.id}
                  className="py-2.5 flex items-center justify-between gap-4 cursor-pointer"
                >
                  <span className="text-sm text-slate-700">{cat.label}</span>
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={() => handleToggleWebCat(cat.id)}
                    className="w-4 h-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                </label>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 space-y-3">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-teal-700" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              {t.blockedDomains}
            </h2>
          </div>
          <form onSubmit={handleAddDomain} className="flex items-center gap-2">
            <input
              type="text"
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="e.g. unmoderated-site.com"
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg whitespace-nowrap shrink-0"
            >
              {t.addDomain}
            </button>
          </form>

          <div className="divide-y divide-slate-200">
            {(child.blockedDomains || []).length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No custom blocked domains.</p>
            ) : (
              (child.blockedDomains || []).map((domain) => (
                <div key={domain} className="py-2 flex items-center justify-between text-sm">
                  <span className="font-mono text-xs text-slate-700">{domain}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveDomain(domain)}
                    className="text-xs text-rose-700 hover:underline"
                  >
                    {t.deleteZone}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
