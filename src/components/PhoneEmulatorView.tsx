import { useState } from 'react';
import {
  AlertTriangle,
  AppWindow,
  Camera,
  CheckCircle2,
  Eye,
  Lock,
  MapPin,
  Mic,
  Phone,
  Shield,
  Smartphone,
  Unlock,
} from 'lucide-react';
import { formatMinutes } from '../i18n';
import type {
  AlertSeverity,
  AlertType,
  AppRule,
  AppRuleStatus,
  ChildDevice,
  DowntimeSchedule,
  GeofenceType,
  GeofenceZone,
  LanguageCode,
  SafetyAlert,
} from '../types';

interface PhoneEmulatorViewProps {
  lang: LanguageCode;
  childrenList: ChildDevice[];
  activeChild: ChildDevice;
  onSelectChild: (childId: string) => void;
  appRules: AppRule[];
  schedules: DowntimeSchedule[];
  geofences: GeofenceZone[];
  alerts: SafetyAlert[];
  onToggleLock: () => Promise<void>;
  onAddBonusTime: () => Promise<void>;
  onUpdateDailyLimit: (mins: number) => Promise<void>;
  onUpdateAppRule: (ruleId: string, status: AppRuleStatus, limitMins: number) => Promise<void>;
  onToggleSchedule: (scheduleId: string, enabled: boolean) => Promise<void>;
  onCreateZone: (input: {
    name: string;
    lat: number;
    lng: number;
    radiusMeters: number;
    notifyEnter: boolean;
    notifyExit: boolean;
    zoneType: GeofenceType;
  }) => Promise<void>;
  onResolveAlert: (alertId: string) => Promise<void>;
  onSimulateUpdate: (
    updates: Partial<{
      usedMinutesToday: number;
      batteryPercent: number;
      activeApp: string;
      activeScreenTitle: string;
      locationLat: number;
      locationLng: number;
      locationLabel: string;
      currentZone: string;
    }>,
    ruleUsageUpdate?: { ruleId: string; usedMinutesToday: number }
  ) => Promise<void>;
  onCreateAlert: (input: {
    type: AlertType;
    severity: AlertSeverity;
    title: string;
    detail: string;
    appName?: string;
  }) => Promise<void>;
  onExitEmulator: () => void;
}

type ParentPhoneTab = 'overview' | 'live' | 'location' | 'apps' | 'alerts';

const SIM_LOCATIONS = [
  { label: 'Home', zone: 'Home', lat: 24.7136, lng: 46.6753 },
  { label: 'Al-Noor Academy', zone: 'Al-Noor Academy', lat: 24.7192, lng: 46.6815 },
  { label: 'Neighborhood Park', zone: 'Neighborhood Park', lat: 24.7105, lng: 46.6838 },
  { label: 'City Boulevard', zone: '', lat: 24.7228, lng: 46.6712 },
];

export function PhoneEmulatorView({
  lang,
  childrenList,
  activeChild,
  onSelectChild,
  appRules,
  schedules,
  geofences,
  alerts,
  onToggleLock,
  onAddBonusTime,
  onUpdateDailyLimit,
  onUpdateAppRule,
  onToggleSchedule,
  onCreateZone,
  onResolveAlert,
  onSimulateUpdate,
  onCreateAlert,
  onExitEmulator,
}: PhoneEmulatorViewProps) {
  const [parentTab, setParentTab] = useState<ParentPhoneTab>('overview');
  const [newZoneName, setNewZoneName] = useState('');
  const [blockedScreen, setBlockedScreen] = useState<{ app: string; reason: string } | null>(null);
  const [childToast, setChildToast] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const remainingMins = Math.max(0, activeChild.dailyLimitMinutes - activeChild.usedMinutesToday);
  const openAlertsCount = alerts.filter((a) => !a.resolved).length;

  const handleKidOpenApp = async (rule: AppRule) => {
    if (activeChild.isLocked) {
      setBlockedScreen({ app: rule.appName, reason: 'Device is locked by parent' });
      return;
    }
    const overDaily = activeChild.usedMinutesToday >= activeChild.dailyLimitMinutes;
    const overAppCap = rule.status === 'limited' && rule.usedMinutesToday >= rule.dailyLimitMinutes;

    if (rule.status === 'blocked' || overDaily || overAppCap) {
      const reason =
        rule.status === 'blocked'
          ? 'Blocked by SafeNest app rule'
          : overDaily
            ? 'Daily screen time allowance reached'
            : `${rule.appName} daily cap reached`;
      setBlockedScreen({ app: rule.appName, reason });
      await onCreateAlert({
        type: 'app_blocked',
        severity: 'warning',
        title: `Blocked launch attempt: ${rule.appName}`,
        detail: `${activeChild.name} tried to open ${rule.appName} (${reason}).`,
        appName: rule.appName,
      });
      return;
    }

    setBusy(true);
    try {
      setBlockedScreen(null);
      setChildToast(`Opened ${rule.appName} (+5m synced)`);
      await onSimulateUpdate(
        {
          activeApp: rule.appName,
          activeScreenTitle: `${rule.appName} · Active on device`,
          usedMinutesToday: activeChild.usedMinutesToday + 5,
          batteryPercent: Math.max(5, activeChild.batteryPercent - 1),
        },
        {
          ruleId: rule.id,
          usedMinutesToday: rule.usedMinutesToday + 5,
        }
      );
    } finally {
      setBusy(false);
    }
  };

  const handleKidMove = async (loc: (typeof SIM_LOCATIONS)[number]) => {
    setBusy(true);
    try {
      const matchedZone = geofences.find(
        (z) => z.name.toLowerCase() === loc.zone.toLowerCase()
      );
      const prevZone = activeChild.currentZone;
      await onSimulateUpdate({
        locationLat: loc.lat,
        locationLng: loc.lng,
        locationLabel: loc.label,
        currentZone: matchedZone ? matchedZone.name : '',
      });
      if (prevZone && !matchedZone) {
        await onCreateAlert({
          type: 'geofence_exit',
          severity: 'warning',
          title: `Left Safe Zone: ${prevZone}`,
          detail: `${activeChild.name} exited ${prevZone} and moved to ${loc.label}.`,
        });
      } else if (matchedZone && matchedZone.name !== prevZone && matchedZone.notifyEnter) {
        await onCreateAlert({
          type: 'geofence_enter',
          severity: 'info',
          title: `Arrived at ${matchedZone.name}`,
          detail: `${activeChild.name} entered Safe Zone ${matchedZone.name}.`,
        });
      }
      setChildToast(`GPS updated to ${loc.label}`);
    } finally {
      setBusy(false);
    }
  };

  const handleKidSos = async () => {
    setBusy(true);
    try {
      await onCreateAlert({
        type: 'sos',
        severity: 'critical',
        title: `SOS Emergency Alert from ${activeChild.name}`,
        detail: `Child pressed SOS at ${activeChild.locationLabel}.`,
      });
      setChildToast('SOS alert sent to Parent phone!');
    } finally {
      setBusy(false);
    }
  };

  const handleParentCommand = async (type: 'snapshot' | 'audio_monitor', title: string, detail: string) => {
    setBusy(true);
    try {
      await onCreateAlert({
        type,
        severity: 'info',
        title,
        detail,
      });
      setChildToast(`Parent requested: ${title}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-0.5">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Interactive Dual-Phone Android Emulator
          </h2>
          <p className="text-xs text-slate-500">
            Test Father&apos;s Parent APK (left) and Kid&apos;s Companion APK (right) live side by side.
          </p>
        </div>
        <button
          type="button"
          onClick={onExitEmulator}
          className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
        >
          Back to Desktop Console
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 justify-items-center items-start">
        {/* LEFT PHONE: FATHER'S PHONE (SafeNest Parent) */}
        <div className="w-full max-w-[360px] space-y-2">
          <div className="text-xs font-semibold text-slate-600 text-center">
            Father&apos;s Phone · SafeNest Parent (com.safenest.parent)
          </div>
          <div className="rounded-[32px] border-[6px] border-slate-900 bg-slate-50 overflow-hidden shadow-lg flex flex-col h-[670px]">
            {/* Android Top App Bar */}
            <div className="bg-teal-700 text-white px-4 pt-3 pb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4" />
                <span className="font-display text-sm font-bold">SafeNest Parent</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums opacity-90">
                {activeChild.name}
              </span>
            </div>

            {/* Child Switcher Strip */}
            {childrenList.length > 1 && (
              <div className="bg-white border-b border-slate-200 px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto">
                {childrenList.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectChild(c.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                      c.id === activeChild.id
                        ? 'bg-teal-700 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            )}

            {/* Parent Phone Body */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
              {parentTab === 'overview' && (
                <>
                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {activeChild.name} · {activeChild.deviceName}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          Code {activeChild.pairingCode} · {activeChild.batteryPercent}% Battery
                        </div>
                      </div>
                      <span
                        className={`text-xs font-semibold ${
                          activeChild.isLocked ? 'text-rose-700' : 'text-emerald-700'
                        }`}
                      >
                        {activeChild.isLocked ? 'Locked' : 'Active'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={onToggleLock}
                        className={`py-2 px-3 rounded-lg text-xs font-semibold text-white flex items-center justify-center gap-1.5 ${
                          activeChild.isLocked ? 'bg-emerald-700' : 'bg-rose-700'
                        }`}
                      >
                        {activeChild.isLocked ? (
                          <Unlock className="w-3.5 h-3.5" />
                        ) : (
                          <Lock className="w-3.5 h-3.5" />
                        )}
                        {activeChild.isLocked ? 'Unlock' : 'Lock Now'}
                      </button>
                      <button
                        type="button"
                        onClick={onAddBonusTime}
                        className="py-2 px-3 rounded-lg text-xs font-semibold text-slate-700 bg-slate-100 border border-slate-200"
                      >
                        +30m Bonus
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="bg-white border border-slate-200 rounded-xl p-3">
                      <div className="text-[11px] text-slate-500">Used Today</div>
                      <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                        {formatMinutes(activeChild.usedMinutesToday, lang)}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        Left: {formatMinutes(remainingMins, lang)}
                      </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-3">
                      <div className="text-[11px] text-slate-500">Open Alerts</div>
                      <div className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                        {openAlertsCount}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {activeChild.currentZone || 'Outside zones'}
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2">
                    <div className="text-xs font-semibold text-slate-900">Active App</div>
                    <div className="text-sm font-medium text-teal-700">
                      {activeChild.activeApp || 'Home Screen'}
                    </div>
                    <div className="text-xs text-slate-500">{activeChild.activeScreenTitle}</div>
                  </div>
                </>
              )}

              {parentTab === 'live' && (
                <div className="space-y-3">
                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5">
                    <div className="text-xs font-semibold text-slate-900">
                      Live Remote Controls
                    </div>
                    <div className="text-xs text-slate-600">
                      Current screen: <span className="font-medium">{activeChild.activeApp}</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleParentCommand(
                            'snapshot',
                            `Screen capture (${activeChild.activeApp})`,
                            `Captured active screen on ${activeChild.deviceName}.`
                          )
                        }
                        className="py-2 px-2 bg-teal-700 text-white rounded-lg text-[11px] font-medium flex flex-col items-center gap-1"
                      >
                        <Smartphone className="w-4 h-4" />
                        Screen
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleParentCommand(
                            'snapshot',
                            'Rear camera photo requested',
                            `Snapshot taken near ${activeChild.locationLabel}.`
                          )
                        }
                        className="py-2 px-2 bg-teal-700 text-white rounded-lg text-[11px] font-medium flex flex-col items-center gap-1"
                      >
                        <Camera className="w-4 h-4" />
                        Camera
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          handleParentCommand(
                            'audio_monitor',
                            'One-way surround audio started',
                            `Listening to ambient sound on ${activeChild.deviceName}.`
                          )
                        }
                        className="py-2 px-2 bg-teal-700 text-white rounded-lg text-[11px] font-medium flex flex-col items-center gap-1"
                      >
                        <Mic className="w-4 h-4" />
                        Audio
                      </button>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2">
                    <div className="text-xs font-semibold text-slate-900">Latest Camera View</div>
                    <img
                      src="/src/assets/images/snapshot_study_desk_1797276442440.jpg"
                      alt="Remote camera preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-36 object-cover rounded-lg border border-slate-200"
                    />
                  </div>
                </div>
              )}

              {parentTab === 'location' && (
                <div className="space-y-3">
                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                    <div className="text-xs font-semibold text-slate-900">Current Location</div>
                    <div className="text-sm font-medium text-teal-800">
                      {activeChild.locationLabel}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                      {activeChild.locationLat.toFixed(4)}, {activeChild.locationLng.toFixed(4)}
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2">
                    <div className="text-xs font-semibold text-slate-900">Add Safe Zone Here</div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newZoneName}
                        onChange={(e) => setNewZoneName(e.target.value)}
                        placeholder="Zone name"
                        className="flex-1 px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!newZoneName.trim()) return;
                          const name = newZoneName.trim();
                          setNewZoneName('');
                          await onCreateZone({
                            name,
                            lat: activeChild.locationLat,
                            lng: activeChild.locationLng,
                            radiusMeters: 250,
                            notifyEnter: true,
                            notifyExit: true,
                            zoneType: 'custom',
                          });
                        }}
                        className="px-3 py-1.5 text-xs font-semibold bg-teal-700 text-white rounded-lg"
                      >
                        Add
                      </button>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                    {geofences.map((z) => (
                      <div key={z.id} className="p-3 flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-900">{z.name}</span>
                        <span className="font-mono text-slate-500">{z.radiusMeters}m</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {parentTab === 'apps' && (
                <div className="space-y-3">
                  <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-slate-900">Daily Limit</span>
                      <span className="font-mono tabular-nums">
                        {formatMinutes(activeChild.dailyLimitMinutes, lang)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={30}
                      max={480}
                      step={15}
                      value={activeChild.dailyLimitMinutes}
                      onChange={(e) => onUpdateDailyLimit(Number(e.target.value))}
                      className="w-full accent-teal-700"
                    />
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                    {appRules.map((rule) => (
                      <div key={rule.id} className="p-3 space-y-2">
                        <div className="flex justify-between items-center text-xs">
                          <span className="font-semibold text-slate-900">{rule.appName}</span>
                          <span className="text-slate-500 tabular-nums">
                            {rule.usedMinutesToday}m used
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded-lg">
                          {(['allowed', 'limited', 'blocked'] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                onUpdateAppRule(
                                  rule.id,
                                  st,
                                  st === 'blocked' ? 0 : rule.dailyLimitMinutes || 45
                                )
                              }
                              className={`py-1 text-[11px] font-medium rounded-md ${
                                rule.status === st
                                  ? st === 'blocked'
                                    ? 'bg-rose-700 text-white'
                                    : st === 'limited'
                                      ? 'bg-amber-600 text-white'
                                      : 'bg-teal-700 text-white'
                                  : 'text-slate-600'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                    {schedules.map((s) => (
                      <div key={s.id} className="p-3 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-medium text-slate-900">{s.title}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {s.startTime} - {s.endTime}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleSchedule(s.id, !s.enabled)}
                          className={`px-2.5 py-1 rounded-md font-medium ${
                            s.enabled
                              ? 'bg-teal-100 text-teal-800'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {s.enabled ? 'On' : 'Off'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {parentTab === 'alerts' && (
                <div className="space-y-2">
                  {alerts.map((a) => (
                    <div
                      key={a.id}
                      className="bg-white border border-slate-200 rounded-xl p-3 space-y-1.5"
                    >
                      <div className="text-xs font-semibold text-slate-900">{a.title}</div>
                      <div className="text-[11px] text-slate-600">{a.detail}</div>
                      <div className="flex items-center justify-between pt-1">
                        <span
                          className={`text-[10px] font-semibold uppercase ${
                            a.severity === 'critical'
                              ? 'text-rose-700'
                              : a.severity === 'warning'
                                ? 'text-amber-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {a.severity}
                        </span>
                        {a.resolved ? (
                          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700">
                            <CheckCircle2 className="w-3 h-3" />
                            Resolved
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onResolveAlert(a.id)}
                            className="text-[11px] font-medium text-teal-700 hover:underline"
                          >
                            Resolve
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Parent Phone Bottom Navigation */}
            <div className="bg-white border-t border-slate-200 px-2 py-1.5 grid grid-cols-5 gap-1">
              {(
                [
                  { id: 'overview', label: 'Home', icon: Shield },
                  { id: 'live', label: 'Live', icon: Eye },
                  { id: 'location', label: 'Map', icon: MapPin },
                  { id: 'apps', label: 'Apps', icon: AppWindow },
                  {
                    id: 'alerts',
                    label: openAlertsCount > 0 ? `Alerts(${openAlertsCount})` : 'Alerts',
                    icon: AlertTriangle,
                  },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = parentTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setParentTab(tab.id)}
                    className={`py-1 flex flex-col items-center gap-0.5 text-[10px] font-medium rounded-lg ${
                      active ? 'text-teal-700' : 'text-slate-500'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="truncate max-w-full">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT PHONE: CHILD'S PHONE (SafeNest Kids) */}
        <div className="w-full max-w-[360px] space-y-2">
          <div className="text-xs font-semibold text-slate-600 text-center">
            Child&apos;s Phone · SafeNest Kids (com.safenest.child)
          </div>
          <div className="rounded-[32px] border-[6px] border-slate-900 bg-slate-50 overflow-hidden shadow-lg flex flex-col h-[670px]">
            {/* Child Top Bar */}
            <div className="bg-sky-700 text-white px-4 pt-3 pb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4" />
                <span className="font-display text-sm font-bold">SafeNest Kids</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums">
                {activeChild.batteryPercent}%
              </span>
            </div>

            {activeChild.isLocked || blockedScreen ? (
              <div className="flex-1 bg-slate-900 text-white p-6 flex flex-col items-center justify-center text-center space-y-4">
                <Lock className="w-14 h-14 text-rose-400" />
                <div className="font-display text-xl font-bold">
                  {activeChild.isLocked
                    ? 'Device Locked by Parent'
                    : `${blockedScreen?.app} is blocked`}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed max-w-xs">
                  {activeChild.isLocked
                    ? 'Ask your parent to unlock your phone from SafeNest Parent.'
                    : blockedScreen?.reason}
                </p>
                {!activeChild.isLocked && blockedScreen && (
                  <button
                    type="button"
                    onClick={() => setBlockedScreen(null)}
                    className="px-4 py-2 text-xs font-semibold bg-teal-700 hover:bg-teal-600 text-white rounded-lg"
                  >
                    Go to Home Screen
                  </button>
                )}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
                <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-1">
                  <div className="text-xs text-slate-500">Protected Device · {activeChild.name}</div>
                  <div className="font-mono text-base font-bold text-sky-700 tabular-nums">
                    Screen Time Left: {formatMinutes(remainingMins, lang)}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Location: {activeChild.locationLabel}
                  </div>
                </div>

                {childToast && (
                  <div className="p-2.5 bg-sky-50 border border-sky-200 rounded-lg text-xs text-sky-900">
                    {childToast}
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700">
                    Tap an App on Child&apos;s Phone
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {appRules.map((rule) => (
                      <button
                        key={rule.id}
                        type="button"
                        disabled={busy}
                        onClick={() => handleKidOpenApp(rule)}
                        className="p-2.5 bg-white border border-slate-200 hover:border-sky-600 rounded-xl text-left transition-colors"
                      >
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {rule.appName}
                        </div>
                        <div
                          className={`text-[11px] ${
                            rule.status === 'blocked'
                              ? 'text-rose-700'
                              : rule.status === 'limited'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          {rule.status}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700">
                    Move Child Location (Test Geofences)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {SIM_LOCATIONS.map((loc) => (
                      <button
                        key={loc.label}
                        type="button"
                        disabled={busy}
                        onClick={() => handleKidMove(loc)}
                        className="p-2 bg-white border border-slate-200 hover:border-sky-600 rounded-lg text-[11px] text-slate-700 flex items-center gap-1.5 truncate"
                      >
                        <MapPin className="w-3 h-3 text-sky-700 shrink-0" />
                        <span className="truncate">{loc.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleKidSos}
                  className="w-full py-3 bg-rose-700 hover:bg-rose-800 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-2"
                >
                  <AlertTriangle className="w-4 h-4" />
                  Send SOS to Parent
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
