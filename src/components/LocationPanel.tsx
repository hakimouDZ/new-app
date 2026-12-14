import { useState, type MouseEvent } from 'react';
import { MapPin, Plus, Trash2, Navigation, Shield } from 'lucide-react';
import { getCopy } from '../i18n';
import type { ChildDevice, GeofenceType, GeofenceZone, LanguageCode } from '../types';

interface LocationPanelProps {
  lang: LanguageCode;
  child: ChildDevice;
  geofences: GeofenceZone[];
  onCreateZone: (input: {
    name: string;
    lat: number;
    lng: number;
    radiusMeters: number;
    notifyEnter: boolean;
    notifyExit: boolean;
    zoneType: GeofenceType;
  }) => Promise<void>;
  onDeleteZone: (zoneId: string) => Promise<void>;
}

const MAP_BOUNDS = {
  minLat: 24.706,
  maxLat: 24.725,
  minLng: 46.668,
  maxLng: 46.692,
};

function projectToSvg(lat: number, lng: number) {
  const x = ((lng - MAP_BOUNDS.minLng) / (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng)) * 800;
  const y = (1 - (lat - MAP_BOUNDS.minLat) / (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat)) * 460;
  return {
    x: Math.max(24, Math.min(776, x)),
    y: Math.max(24, Math.min(436, y)),
  };
}

function unprojectFromSvg(x: number, y: number) {
  const lng = MAP_BOUNDS.minLng + (x / 800) * (MAP_BOUNDS.maxLng - MAP_BOUNDS.minLng);
  const lat = MAP_BOUNDS.minLat + (1 - y / 460) * (MAP_BOUNDS.maxLat - MAP_BOUNDS.minLat);
  return {
    lat: Number(lat.toFixed(4)),
    lng: Number(lng.toFixed(4)),
  };
}

export function LocationPanel({
  lang,
  child,
  geofences,
  onCreateZone,
  onDeleteZone,
}: LocationPanelProps) {
  const t = getCopy(lang);
  const [zoneName, setZoneName] = useState('');
  const [zoneType, setZoneType] = useState<GeofenceType>('custom');
  const [radiusMeters, setRadiusMeters] = useState(250);
  const [notifyEnter, setNotifyEnter] = useState(true);
  const [notifyExit, setNotifyExit] = useState(true);
  const [draftCoords, setDraftCoords] = useState<{ lat: number; lng: number }>({
    lat: 24.7165,
    lng: 46.6785,
  });
  const [saving, setSaving] = useState(false);

  const childPos = projectToSvg(child.locationLat, child.locationLng);
  const draftPos = projectToSvg(draftCoords.lat, draftCoords.lng);

  const handleMapClick = (e: MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 800;
    const y = ((e.clientY - rect.top) / rect.height) * 460;
    setDraftCoords(unprojectFromSvg(x, y));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!zoneName.trim()) return;
    setSaving(true);
    try {
      await onCreateZone({
        name: zoneName.trim(),
        lat: draftCoords.lat,
        lng: draftCoords.lng,
        radiusMeters,
        notifyEnter,
        notifyExit,
        zoneType,
      });
      setZoneName('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Interactive Cartographic Map */}
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Navigation className="w-5 h-5 text-teal-700" />
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                {t.gpsTracker}
              </h2>
              <p className="text-xs text-slate-500 tabular-nums">
                {child.locationLabel} · {child.locationLat.toFixed(4)}, {child.locationLng.toFixed(4)}
              </p>
            </div>
          </div>
          <span className="text-xs text-slate-500">
            Click map to position a new Safe Zone
          </span>
        </div>

        <div className="rounded-lg border border-slate-200 overflow-hidden bg-[#EEF2F0]">
          <svg
            viewBox="0 0 800 460"
            onClick={handleMapClick}
            className="w-full h-auto cursor-crosshair select-none block"
          >
            {/* Neighborhood land blocks & parks */}
            <rect x="0" y="0" width="800" height="460" fill="#F1F5F2" />
            <rect x="40" y="35" width="190" height="130" rx="8" fill="#E6ECE8" />
            <rect x="275" y="45" width="220" height="120" rx="8" fill="#E6ECE8" />
            <rect x="535" y="35" width="215" height="145" rx="8" fill="#DDEADF" />
            <rect x="55" y="210" width="205" height="185" rx="8" fill="#E6ECE8" />
            <rect x="300" y="210" width="210" height="175" rx="8" fill="#E6ECE8" />
            <rect x="545" y="225" width="205" height="180" rx="8" fill="#DCE9DD" />

            {/* Major avenues */}
            <path
              d="M 0 190 L 800 190 M 0 415 L 800 415 M 255 0 L 255 460 M 520 0 L 520 460"
              stroke="#FFFFFF"
              strokeWidth="12"
            />
            <path
              d="M 0 95 L 800 95 M 130 0 L 130 460 M 650 0 L 650 460"
              stroke="#FFFFFF"
              strokeWidth="6"
            />

            {/* Breadcrumb trail */}
            <path
              d={`M 230 310 Q 340 220 ${childPos.x} ${childPos.y}`}
              fill="none"
              stroke="#0F766E"
              strokeWidth="2.5"
              strokeDasharray="6 6"
              opacity="0.6"
            />

            {/* Saved Geofence Safe Zones */}
            {geofences.map((zone) => {
              const p = projectToSvg(zone.lat, zone.lng);
              const rPx = Math.max(26, Math.min(115, zone.radiusMeters * 0.16));
              return (
                <g key={zone.id}>
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={rPx}
                    fill="#0D9488"
                    fillOpacity="0.12"
                    stroke="#0F766E"
                    strokeWidth="1.75"
                    strokeDasharray="5 4"
                  />
                  <circle cx={p.x} cy={p.y} r="4.5" fill="#0F766E" />
                  <text
                    x={p.x}
                    y={p.y - rPx - 6}
                    textAnchor="middle"
                    className="fill-slate-700 text-[11px] font-semibold"
                  >
                    {zone.name} ({zone.radiusMeters}m)
                  </text>
                </g>
              );
            })}

            {/* Draft Pin for New Zone */}
            <g opacity="0.85">
              <circle
                cx={draftPos.x}
                cy={draftPos.y}
                r={Math.max(22, Math.min(110, radiusMeters * 0.16))}
                fill="#D97706"
                fillOpacity="0.1"
                stroke="#D97706"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <circle cx={draftPos.x} cy={draftPos.y} r="5" fill="#D97706" />
            </g>

            {/* Child Live GPS Pin */}
            <g>
              <circle cx={childPos.x} cy={childPos.y} r="20" fill="#0F766E" fillOpacity="0.2" />
              <circle
                cx={childPos.x}
                cy={childPos.y}
                r="10"
                fill="#0F766E"
                stroke="#FFFFFF"
                strokeWidth="3"
              />
              <rect
                x={childPos.x - 42}
                y={childPos.y + 15}
                width="84"
                height="20"
                rx="4"
                fill="#0F172A"
              />
              <text
                x={childPos.x}
                y={childPos.y + 29}
                textAnchor="middle"
                className="fill-white text-[11px] font-medium"
              >
                {child.name}
              </text>
            </g>
          </svg>
        </div>
      </div>

      {/* Safe Zones Management */}
      <div className="lg:col-span-4 space-y-6">
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-teal-700" />
            <h3 className="font-display text-sm font-semibold text-slate-900">
              {t.createSafeZone}
            </h3>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {t.zoneName}
              </label>
              <input
                type="text"
                required
                maxLength={50}
                value={zoneName}
                onChange={(e) => setZoneName(e.target.value)}
                placeholder="e.g. Grandma's House"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.zoneType}
                </label>
                <select
                  value={zoneType}
                  onChange={(e) => setZoneType(e.target.value as GeofenceType)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="home">Home</option>
                  <option value="school">School</option>
                  <option value="park">Park</option>
                  <option value="custom">Custom</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {t.radiusMeters}
                </label>
                <input
                  type="number"
                  min={50}
                  max={5000}
                  step={50}
                  value={radiusMeters}
                  onChange={(e) => setRadiusMeters(Number(e.target.value) || 200)}
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div className="text-xs font-mono text-slate-500 tabular-nums">
              Pin: {draftCoords.lat.toFixed(4)}, {draftCoords.lng.toFixed(4)}
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyEnter}
                  onChange={(e) => setNotifyEnter(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                {t.notifyEnter}
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={notifyExit}
                  onChange={(e) => setNotifyExit(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                {t.notifyExit}
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving || !zoneName.trim()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.saveZone}
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            {t.safeZones} ({geofences.length})
          </h3>
          {geofences.length === 0 ? (
            <p className="text-xs text-slate-500">No safe zones configured yet.</p>
          ) : (
            <div className="divide-y divide-slate-200">
              {geofences.map((zone) => (
                <div key={zone.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-medium text-slate-900 truncate">
                      <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                      <span className="truncate">{zone.name}</span>
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {zone.radiusMeters}m · {zone.zoneType}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteZone(zone.id)}
                    aria-label={`${t.deleteZone} ${zone.name}`}
                    className="p-1.5 text-slate-400 hover:text-rose-700 rounded-md transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
