import { useEffect, useState } from 'react';
import { Camera, Mic, MicOff, Monitor, Smartphone, Volume2 } from 'lucide-react';
import { getCopy } from '../i18n';
import type { ChildDevice, LanguageCode, SafetyAlert } from '../types';

interface LiveMonitorPanelProps {
  lang: LanguageCode;
  child: ChildDevice;
  alerts: SafetyAlert[];
  onLogMonitorEvent: (
    type: 'snapshot' | 'audio_monitor',
    title: string,
    detail: string
  ) => Promise<void>;
}

export function LiveMonitorPanel({
  lang,
  child,
  alerts,
  onLogMonitorEvent,
}: LiveMonitorPanelProps) {
  const t = getCopy(lang);
  const [cameraSide, setCameraSide] = useState<'front' | 'rear'>('rear');
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [snapshotTime, setSnapshotTime] = useState<string | null>(null);
  const [isAudioListening, setIsAudioListening] = useState(false);
  const [waveBars, setWaveBars] = useState<number[]>(() =>
    Array.from({ length: 24 }, () => 18)
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);

  useEffect(() => {
    if (!isAudioListening) {
      setWaveBars(Array.from({ length: 24 }, () => 14));
      return;
    }
    const timer = window.setInterval(() => {
      setWaveBars(
        Array.from({ length: 24 }, () => Math.floor(15 + Math.random() * 75))
      );
    }, 220);
    return () => window.clearInterval(timer);
  }, [isAudioListening]);

  const handleScreenSnapshot = async () => {
    setBusyAction('screen');
    try {
      await onLogMonitorEvent(
        'snapshot',
        `Screen snapshot captured (${child.activeApp})`,
        `Viewed active screen "${child.activeScreenTitle}" on ${child.deviceName}.`
      );
      setSnapshotTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } finally {
      setBusyAction(null);
    }
  };

  const handleRemotePhoto = async () => {
    setBusyAction('camera');
    try {
      setSnapshotUrl('/src/assets/images/snapshot_study_desk_1797276442440.jpg');
      setSnapshotTime(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      await onLogMonitorEvent(
        'snapshot',
        `Remote ${cameraSide} camera snapshot`,
        `Captured ambient surroundings photo from ${child.deviceName} (${child.locationLabel}).`
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleAudio = async () => {
    const next = !isAudioListening;
    setIsAudioListening(next);
    if (next) {
      await onLogMonitorEvent(
        'audio_monitor',
        'One-way surround audio started',
        `Parent initiated ambient audio check on ${child.deviceName}.`
      );
    }
  };

  const monitorEvents = alerts.filter(
    (a) => a.type === 'snapshot' || a.type === 'audio_monitor'
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Live Screen Mirror */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <Monitor className="w-5 h-5 text-teal-700" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                {t.liveScreenMirror}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleScreenSnapshot}
              disabled={busyAction === 'screen'}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {t.captureScreen}
            </button>
          </div>

          {/* Device Frame Projection */}
          <div className="mx-auto max-w-[270px] rounded-2xl border-4 border-slate-900 bg-slate-900 p-2">
            <div className="rounded-xl bg-slate-50 overflow-hidden aspect-[9/16] flex flex-col justify-between p-4">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 tabular-nums">
                <span>{child.deviceName}</span>
                <span>{child.batteryPercent}%</span>
              </div>

              {child.isLocked ? (
                <div className="text-center space-y-2 py-8">
                  <Smartphone className="w-10 h-10 text-rose-600 mx-auto" />
                  <div className="font-display text-sm font-semibold text-slate-900">
                    {t.simLockedOverlay}
                  </div>
                  <p className="text-xs text-slate-500">
                    Screen access paused by parent console.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 my-auto">
                  <div className="text-xs font-medium text-teal-700">
                    Active App · {child.platform.toUpperCase()}
                  </div>
                  <div className="font-display text-xl font-bold text-slate-900">
                    {child.activeApp || 'Home Screen'}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {child.activeScreenTitle || 'Viewing launcher home grid'}
                  </p>
                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>Session active</span>
                    <span>{child.usedMinutesToday}m today</span>
                  </div>
                </div>
              )}

              <div className="text-[11px] text-slate-400 text-center tabular-nums">
                {snapshotTime ? `Last capture ${snapshotTime}` : 'Live telemetry synced'}
              </div>
            </div>
          </div>
        </div>

        {/* Remote Camera & One-Way Audio */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Camera className="w-5 h-5 text-teal-700" />
                <h2 className="font-display text-base font-semibold text-slate-900">
                  {t.remoteCamera}
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setCameraSide('front')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      cameraSide === 'front'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.frontCamera}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCameraSide('rear')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      cameraSide === 'rear'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t.rearCamera}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleRemotePhoto}
                  disabled={busyAction === 'camera'}
                  className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  {t.takePhoto}
                </button>
              </div>
            </div>

            {snapshotUrl ? (
              <div className="relative rounded-lg overflow-hidden border border-slate-200 bg-slate-100 aspect-[16/9]">
                <img
                  src={snapshotUrl}
                  alt="Remote camera snapshot"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-3 flex items-center justify-between text-xs text-white">
                  <span>
                    {cameraSide === 'front' ? t.frontCamera : t.rearCamera} · {child.locationLabel}
                  </span>
                  <span className="font-mono tabular-nums">{snapshotTime}</span>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 py-10 px-4 text-center space-y-2">
                <Camera className="w-7 h-7 text-slate-400 mx-auto" />
                <p className="text-sm text-slate-600">
                  Select front or rear lens and request a snapshot to check {child.name}&apos;s surroundings.
                </p>
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Volume2 className="w-5 h-5 text-teal-700" />
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900">
                    {t.surroundAudio}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {isAudioListening ? t.audioListeningActive : t.audioListeningIdle}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleToggleAudio}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  isAudioListening
                    ? 'bg-rose-700 hover:bg-rose-800 text-white'
                    : 'bg-teal-700 hover:bg-teal-800 text-white'
                }`}
              >
                {isAudioListening ? (
                  <MicOff className="w-3.5 h-3.5" />
                ) : (
                  <Mic className="w-3.5 h-3.5" />
                )}
                {isAudioListening ? t.stopListening : t.startListening}
              </button>
            </div>

            <div className="h-20 bg-slate-50 border border-slate-200 rounded-lg px-4 flex items-center gap-1.5">
              {waveBars.map((val, idx) => (
                <div
                  key={idx}
                  className={`flex-1 rounded-full transition-all duration-150 ${
                    isAudioListening ? 'bg-teal-600' : 'bg-slate-300'
                  }`}
                  style={{ height: `${val}%` }}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Monitoring History */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h3 className="font-display text-base font-semibold text-slate-900">
          {t.recentCaptures}
        </h3>
        {monitorEvents.length === 0 ? (
          <p className="text-sm text-slate-500">
            No remote camera snapshots or audio sessions recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-200">
            {monitorEvents.slice(0, 6).map((evt) => (
              <div key={evt.id} className="py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-medium text-slate-900">{evt.title}</div>
                  <div className="text-xs text-slate-500">{evt.detail}</div>
                </div>
                <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                  {evt.type === 'snapshot' ? 'Photo' : 'Audio'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
