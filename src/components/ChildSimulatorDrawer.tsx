import { useState } from 'react';
import {
  AlertOctagon,
  Lock,
  MapPin,
  MessageSquareWarning,
  Smartphone,
  X,
} from 'lucide-react';
import { getCopy } from '../i18n';
import type {
  AlertSeverity,
  AlertType,
  AppRule,
  ChildDevice,
  GeofenceZone,
  LanguageCode,
} from '../types';

interface ChildSimulatorDrawerProps {
  lang: LanguageCode;
  open: boolean;
  onClose: () => void;
  child: ChildDevice;
  appRules: AppRule[];
  geofences: GeofenceZone[];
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
}

const LOCATION_PRESETS = [
  { label: 'Home · Living Room', zone: 'Home', lat: 24.7136, lng: 46.6753 },
  { label: 'Al-Noor Academy · Gate B', zone: 'Al-Noor Academy', lat: 24.7192, lng: 46.6815 },
  { label: 'Neighborhood Park', zone: 'Neighborhood Park', lat: 24.7105, lng: 46.6838 },
  { label: 'City Boulevard (Outside Zones)', zone: '', lat: 24.7228, lng: 46.6712 },
];

export function ChildSimulatorDrawer({
  lang,
  open,
  onClose,
  child,
  appRules,
  geofences,
  onSimulateUpdate,
  onCreateAlert,
}: ChildSimulatorDrawerProps) {
  const t = getCopy(lang);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleLaunchApp = async (rule: AppRule) => {
    if (child.isLocked) {
      setFeedback(`${t.simLockedOverlay}: ${rule.appName} cannot open while locked.`);
      return;
    }
    setBusy(true);
    try {
      const overDailyCap = child.usedMinutesToday >= child.dailyLimitMinutes;
      const overAppCap = rule.status === 'limited' && rule.usedMinutesToday >= rule.dailyLimitMinutes;
      if (rule.status === 'blocked' || overDailyCap || overAppCap) {
        const reason =
          rule.status === 'blocked'
            ? 'Blocked by parent rule'
            : overDailyCap
              ? 'Daily screen allowance reached'
              : `${rule.appName} daily cap reached`;
        setFeedback(`${t.simBlockedNotice}: ${rule.appName} (${reason})`);
        await onCreateAlert({
          type: 'app_blocked',
          severity: 'warning',
          title: `Blocked launch attempt: ${rule.appName}`,
          detail: `${child.name} tried to open ${rule.appName} (${reason}).`,
          appName: rule.appName,
        });
      } else {
        setFeedback(`Opened ${rule.appName} (+5m logged to parent dashboard).`);
        await onSimulateUpdate(
          {
            activeApp: rule.appName,
            activeScreenTitle: `${rule.appName} · Active session`,
            usedMinutesToday: child.usedMinutesToday + 5,
            batteryPercent: Math.max(5, child.batteryPercent - 1),
          },
          {
            ruleId: rule.id,
            usedMinutesToday: rule.usedMinutesToday + 5,
          }
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (preset: (typeof LOCATION_PRESETS)[number]) => {
    setBusy(true);
    try {
      const matchingZone = geofences.find(
        (z) => z.name.toLowerCase() === preset.zone.toLowerCase()
      );
      const prevZone = child.currentZone;
      await onSimulateUpdate({
        locationLat: preset.lat,
        locationLng: preset.lng,
        locationLabel: preset.label,
        currentZone: matchingZone ? matchingZone.name : '',
      });

      if (prevZone && !matchingZone) {
        await onCreateAlert({
          type: 'geofence_exit',
          severity: 'warning',
          title: `Left Safe Zone: ${prevZone}`,
          detail: `${child.name} moved to ${preset.label} outside configured safe zones.`,
        });
      } else if (matchingZone && matchingZone.name !== prevZone && matchingZone.notifyEnter) {
        await onCreateAlert({
          type: 'geofence_enter',
          severity: 'info',
          title: `Arrived at ${matchingZone.name}`,
          detail: `${child.name} entered Safe Zone "${matchingZone.name}".`,
        });
      }
      setFeedback(`GPS updated: ${preset.label}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSocialFlag = async () => {
    setBusy(true);
    try {
      await onCreateAlert({
        type: 'social_flag',
        severity: 'critical',
        title: 'Flagged WhatsApp message preview',
        detail: 'Incoming message from unsaved contact detected during notification sync.',
        appName: 'WhatsApp',
      });
      setFeedback('Social notification synced to parent Alerts.');
    } finally {
      setBusy(false);
    }
  };

  const handleSos = async () => {
    setBusy(true);
    try {
      await onCreateAlert({
        type: 'sos',
        severity: 'critical',
        title: `SOS Emergency Alert from ${child.name}`,
        detail: `Child pressed emergency SOS at ${child.locationLabel} (${child.locationLat.toFixed(4)}, ${child.locationLng.toFixed(4)}).`,
      });
      setFeedback('Emergency SOS sent to parent console.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-y-0 right-0 z-40 w-full max-w-sm bg-white border-l border-slate-200 shadow-xl flex flex-col">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-teal-700" />
          <h2 className="font-display text-sm font-semibold text-slate-900">
            {t.simulatorTitle}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close simulator"
          className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        <p className="text-xs text-slate-600 leading-relaxed">{t.simulatorDesc}</p>

        {/* Mini Child Phone State */}
        <div className="p-3.5 rounded-lg bg-slate-900 text-white space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-300 tabular-nums">
            <span>{child.name} · {child.deviceName}</span>
            <span>{child.batteryPercent}%</span>
          </div>
          {child.isLocked ? (
            <div className="py-3 flex items-center gap-2 text-rose-300 text-xs font-medium">
              <Lock className="w-4 h-4 shrink-0" />
              <span>{t.simLockedOverlay}</span>
            </div>
          ) : (
            <div className="text-xs text-slate-200">
              Active: <span className="font-semibold text-white">{child.activeApp}</span>
            </div>
          )}
        </div>

        {feedback && (
          <div className="p-3 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-800">
            {feedback}
          </div>
        )}

        {/* Simulate Opening Apps */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700">{t.simLaunchApp}</div>
          <div className="grid grid-cols-2 gap-2">
            {appRules.map((rule) => (
              <button
                key={rule.id}
                type="button"
                disabled={busy}
                onClick={() => handleLaunchApp(rule)}
                className="p-2.5 text-left border border-slate-200 hover:border-teal-600 rounded-lg transition-colors bg-white disabled:opacity-50"
              >
                <div className="text-xs font-semibold text-slate-900 truncate">{rule.appName}</div>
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

        {/* Simulate Location Change */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-slate-700">{t.simMoveLocation}</div>
          <div className="space-y-1.5">
            {LOCATION_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={busy}
                onClick={() => handleMove(preset)}
                className="w-full px-3 py-2 text-left text-xs text-slate-700 border border-slate-200 hover:border-teal-600 rounded-lg flex items-center gap-2 transition-colors disabled:opacity-50"
              >
                <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                <span className="truncate">{preset.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Simulate Social Notification & SOS */}
        <div className="pt-2 border-t border-slate-200 space-y-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleSocialFlag}
            className="w-full px-3 py-2 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg flex items-center justify-center gap-2 transition-colors"
          >
            <MessageSquareWarning className="w-4 h-4" />
            {t.simSocialMessage}
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleSos}
            className="w-full px-3 py-2 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg flex items-center justify-center gap-2 transition-colors"
          >
            <AlertOctagon className="w-4 h-4" />
            {t.simSos}
          </button>
        </div>
      </div>
    </div>
  );
}
