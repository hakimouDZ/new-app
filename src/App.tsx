import { useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { Download, Globe, LogOut, MonitorSmartphone, Plus, Smartphone, Users } from 'lucide-react';
import { auth } from './firebase';
import { getCopy } from './i18n';
import {
  createGeofence,
  createSafetyAlert,
  createSchedule,
  deleteGeofence,
  deleteSchedule,
  ensureParentProfile,
  pairNewChildDevice,
  resolveSafetyAlert,
  seedSampleFamily,
  simulateChildAction,
  subscribeChildren,
  subscribeChildSubcollections,
  toggleChildLock,
  toggleScheduleEnabled,
  updateAppRuleStatus,
  updateChildDailyLimit,
  updateParentLanguage,
  updateWebFilters,
} from './services/familyService';
import type {
  AppRule,
  ChildDevice,
  DowntimeSchedule,
  GeofenceZone,
  LanguageCode,
  SafetyAlert,
} from './types';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { OverviewPanel } from './components/OverviewPanel';
import { LiveMonitorPanel } from './components/LiveMonitorPanel';
import { LocationPanel } from './components/LocationPanel';
import { AppsAndTimePanel } from './components/AppsAndTimePanel';
import { AlertsPanel } from './components/AlertsPanel';
import { PairDeviceModal } from './components/PairDeviceModal';
import { ChildSimulatorDrawer } from './components/ChildSimulatorDrawer';
import { AndroidApkGuideModal } from './components/AndroidApkGuideModal';
import { PhoneEmulatorView } from './components/PhoneEmulatorView';

type TabKey = 'overview' | 'live' | 'location' | 'apps' | 'alerts';

function SafeNestWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [lang, setLang] = useState<LanguageCode>('en');

  const [children, setChildren] = useState<ChildDevice[]>([]);
  const [loadingChildren, setLoadingChildren] = useState(true);
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);

  const [appRules, setAppRules] = useState<AppRule[]>([]);
  const [schedules, setSchedules] = useState<DowntimeSchedule[]>([]);
  const [geofences, setGeofences] = useState<GeofenceZone[]>([]);
  const [alerts, setAlerts] = useState<SafetyAlert[]>([]);

  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [pairOpen, setPairOpen] = useState(false);
  const [simOpen, setSimOpen] = useState(false);
  const [emulatorMode, setEmulatorMode] = useState(false);
  const [apkModalOpen, setApkModalOpen] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const t = getCopy(lang);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        const profile = await ensureParentProfile(
          nextUser.uid,
          nextUser.displayName || 'Parent',
          nextUser.email || 'parent@example.com'
        );
        if (profile?.preferredLang) {
          setLang(profile.preferredLang);
        }
      } else {
        setChildren([]);
        setSelectedChildId(null);
        setLoadingChildren(false);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid) return;
    setLoadingChildren(true);
    const unsub = subscribeChildren(uid, (items) => {
      setChildren(items);
      setLoadingChildren(false);
      setSelectedChildId((prev) => {
        if (prev && items.some((c) => c.id === prev)) return prev;
        return items[0]?.id ?? null;
      });
    });
    return unsub;
  }, [authReady, uid]);

  useEffect(() => {
    if (!authReady || !uid || !selectedChildId) {
      setAppRules([]);
      setSchedules([]);
      setGeofences([]);
      setAlerts([]);
      return;
    }
    return subscribeChildSubcollections(uid, selectedChildId, {
      onAppRules: setAppRules,
      onSchedules: setSchedules,
      onGeofences: setGeofences,
      onAlerts: setAlerts,
    });
  }, [authReady, uid, selectedChildId]);

  const handleEmailAuth = async ({
    mode,
    email,
    password,
    fullName,
  }: {
    mode: 'signin' | 'signup';
    email: string;
    password: string;
    fullName: string;
  }) => {
    setSigningIn(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      if (mode === 'signup') {
        const cred = await createUserWithEmailAndPassword(auth, email, password);
        if (fullName) {
          await updateProfile(cred.user, { displayName: fullName });
        }
        await ensureParentProfile(cred.user.uid, fullName || 'Parent', email);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Sign-in failed';
      if (msg.includes('operation-not-allowed')) {
        setAuthError(
          'Email/Password sign-in is not enabled yet. Enable Email/Password in Firebase Console -> Authentication -> Sign-in method.'
        );
      } else {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleResetPassword = async (email: string) => {
    if (!email) return;
    setSigningIn(true);
    setAuthError(null);
    setAuthNotice(null);
    try {
      await sendPasswordResetEmail(auth, email);
      setAuthNotice(t.authResetSent);
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Failed to send reset email');
    } finally {
      setSigningIn(false);
    }
  };

  const handleToggleLang = async () => {
    const next: LanguageCode = lang === 'en' ? 'ar' : 'en';
    setLang(next);
    if (uid) {
      await updateParentLanguage(uid, next);
    }
  };

  const handleLoadSampleFamily = async () => {
    if (!uid) return;
    setSeeding(true);
    try {
      await seedSampleFamily(uid);
    } finally {
      setSeeding(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm text-slate-500">{t.loadingFamily}</p>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthGate
        lang={lang}
        onToggleLang={handleToggleLang}
        onEmailAuth={handleEmailAuth}
        onResetPassword={handleResetPassword}
        signingIn={signingIn}
        authError={authError}
        authNotice={authNotice}
      />
    );
  }

  const activeChild = children.find((c) => c.id === selectedChildId) || null;
  const openAlertCount = alerts.filter((a) => !a.resolved).length;

  const navItems: { key: TabKey; label: string }[] = [
    { key: 'overview', label: t.navOverview },
    { key: 'live', label: t.navLive },
    { key: 'location', label: t.navLocation },
    { key: 'apps', label: t.navAppsTime },
    {
      key: 'alerts',
      label: openAlertCount > 0 ? `${t.navAlerts} (${openAlertCount})` : t.navAlerts,
    },
  ];

  return (
    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-8">
          <a
            href="#overview"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('overview');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            {t.brand}
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveTab(item.key)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === item.key
                    ? 'border-teal-700 text-slate-900 font-semibold'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setPairOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {t.pairDevice}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Tab Navigation */}
      <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2 overflow-x-auto flex items-center gap-4">
        {navItems.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setActiveTab(item.key)}
            className={`text-xs font-medium py-1.5 border-b-2 whitespace-nowrap shrink-0 ${
              activeTab === item.key
                ? 'border-teal-700 text-slate-900 font-semibold'
                : 'border-transparent text-slate-600'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Workspace Toolbar (Child Switcher, Simulator, Bilingual Toggle, Account) */}
      <div className="bg-white/80 border-b border-slate-200 px-6 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {children.length > 0 && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {children.map((child) => (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => setSelectedChildId(child.id)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      child.id === selectedChildId
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {child.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeChild && (
              <button
                type="button"
                onClick={() => setEmulatorMode((m) => !m)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  emulatorMode
                    ? 'bg-teal-700 border-teal-700 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <MonitorSmartphone className="w-3.5 h-3.5" />
                {lang === 'ar'
                  ? emulatorMode
                    ? 'عرض سطح المكتب'
                    : 'محاكي الهاتفين'
                  : emulatorMode
                    ? 'Desktop View'
                    : 'Phone Emulator'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setApkModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-teal-700" />
              {lang === 'ar' ? 'تطبيقات أندرويد' : 'Android APKs'}
            </button>

            {activeChild && (
              <button
                type="button"
                onClick={() => setSimOpen((s) => !s)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  simOpen
                    ? 'bg-teal-50 border-teal-300 text-teal-800'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                {simOpen ? t.hideSimulator : t.childSimulator}
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleLang}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg whitespace-nowrap"
            >
              <Globe className="w-3.5 h-3.5 text-teal-700" />
              {lang === 'en' ? 'العربية' : 'English'}
            </button>

            <button
              type="button"
              onClick={() => signOut(auth)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t.signOut}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 px-6 py-8">
        <div className="max-w-7xl mx-auto">
          {loadingChildren ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-32 bg-white border border-slate-200 rounded-xl animate-pulse"
                />
              ))}
            </div>
          ) : !activeChild ? (
            <div className="max-w-xl mx-auto my-12 bg-white border border-slate-200 rounded-xl p-8 text-center space-y-5">
              <Smartphone className="w-10 h-10 text-teal-700 mx-auto" />
              <div className="space-y-2">
                <h1 className="font-display text-xl font-semibold text-slate-900">
                  {t.noChildrenTitle}
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed">{t.noChildrenDesc}</p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleLoadSampleFamily}
                  disabled={seeding}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
                >
                  <Users className="w-3.5 h-3.5" />
                  {seeding ? '...' : t.loadSampleFamily}
                </button>
                <button
                  type="button"
                  onClick={() => setPairOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t.pairFirstDevice}
                </button>
              </div>
            </div>
          ) : emulatorMode ? (
            <PhoneEmulatorView
              lang={lang}
              childrenList={children}
              activeChild={activeChild}
              onSelectChild={setSelectedChildId}
              appRules={appRules}
              schedules={schedules}
              geofences={geofences}
              alerts={alerts}
              onToggleLock={() =>
                toggleChildLock(uid!, activeChild.id, !activeChild.isLocked)
              }
              onAddBonusTime={() =>
                updateChildDailyLimit(
                  uid!,
                  activeChild.id,
                  Math.min(720, activeChild.dailyLimitMinutes + 30)
                )
              }
              onUpdateDailyLimit={(mins) =>
                updateChildDailyLimit(uid!, activeChild.id, mins)
              }
              onUpdateAppRule={(ruleId, status, limitMins) =>
                updateAppRuleStatus(uid!, activeChild.id, ruleId, status, limitMins)
              }
              onToggleSchedule={(schedId, enabled) =>
                toggleScheduleEnabled(uid!, activeChild.id, schedId, enabled)
              }
              onCreateZone={(input) => createGeofence(uid!, activeChild.id, input)}
              onResolveAlert={(alertId) =>
                resolveSafetyAlert(uid!, activeChild.id, alertId)
              }
              onSimulateUpdate={(updates, ruleUsageUpdate) =>
                simulateChildAction(uid!, activeChild.id, updates, ruleUsageUpdate)
              }
              onCreateAlert={(input) => createSafetyAlert(uid!, activeChild.id, input)}
              onExitEmulator={() => setEmulatorMode(false)}
            />
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewPanel
                  lang={lang}
                  child={activeChild}
                  appRules={appRules}
                  geofences={geofences}
                  alerts={alerts}
                  onToggleLock={() =>
                    toggleChildLock(uid!, activeChild.id, !activeChild.isLocked)
                  }
                  onAddBonusTime={() =>
                    updateChildDailyLimit(
                      uid!,
                      activeChild.id,
                      Math.min(720, activeChild.dailyLimitMinutes + 30)
                    )
                  }
                  onNavigateTab={setActiveTab}
                />
              )}

              {activeTab === 'live' && (
                <LiveMonitorPanel
                  lang={lang}
                  child={activeChild}
                  alerts={alerts}
                  onLogMonitorEvent={(type, title, detail) =>
                    createSafetyAlert(uid!, activeChild.id, {
                      type,
                      severity: 'info',
                      title,
                      detail,
                    })
                  }
                />
              )}

              {activeTab === 'location' && (
                <LocationPanel
                  lang={lang}
                  child={activeChild}
                  geofences={geofences}
                  onCreateZone={(input) => createGeofence(uid!, activeChild.id, input)}
                  onDeleteZone={(zoneId) => deleteGeofence(uid!, activeChild.id, zoneId)}
                />
              )}

              {activeTab === 'apps' && (
                <AppsAndTimePanel
                  lang={lang}
                  child={activeChild}
                  appRules={appRules}
                  schedules={schedules}
                  onUpdateDailyLimit={(mins) =>
                    updateChildDailyLimit(uid!, activeChild.id, mins)
                  }
                  onToggleLock={() =>
                    toggleChildLock(uid!, activeChild.id, !activeChild.isLocked)
                  }
                  onUpdateAppRule={(ruleId, status, limitMins) =>
                    updateAppRuleStatus(uid!, activeChild.id, ruleId, status, limitMins)
                  }
                  onCreateSchedule={(input) =>
                    createSchedule(uid!, activeChild.id, input)
                  }
                  onToggleSchedule={(schedId, enabled) =>
                    toggleScheduleEnabled(uid!, activeChild.id, schedId, enabled)
                  }
                  onDeleteSchedule={(schedId) =>
                    deleteSchedule(uid!, activeChild.id, schedId)
                  }
                  onUpdateWebFilters={(cats, domains) =>
                    updateWebFilters(uid!, activeChild.id, cats, domains)
                  }
                />
              )}

              {activeTab === 'alerts' && (
                <AlertsPanel
                  lang={lang}
                  alerts={alerts}
                  onResolveAlert={(alertId) =>
                    resolveSafetyAlert(uid!, activeChild.id, alertId)
                  }
                />
              )}
            </>
          )}
        </div>
      </main>

      <PairDeviceModal
        lang={lang}
        open={pairOpen}
        onClose={() => setPairOpen(false)}
        onSubmit={async (input) => {
          if (!uid) return;
          const newId = await pairNewChildDevice(uid, input);
          setSelectedChildId(newId);
        }}
      />

      {activeChild && uid && (
        <ChildSimulatorDrawer
          lang={lang}
          open={simOpen}
          onClose={() => setSimOpen(false)}
          child={activeChild}
          appRules={appRules}
          geofences={geofences}
          onSimulateUpdate={(updates, ruleUsageUpdate) =>
            simulateChildAction(uid, activeChild.id, updates, ruleUsageUpdate)
          }
          onCreateAlert={(input) => createSafetyAlert(uid, activeChild.id, input)}
        />
      )}

      <AndroidApkGuideModal
        lang={lang}
        open={apkModalOpen}
        onClose={() => setApkModalOpen(false)}
        activeChild={activeChild}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SafeNestWorkspace />
    </ErrorBoundary>
  );
}
