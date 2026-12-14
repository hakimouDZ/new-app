import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  VALIDATION_LIMITS,
  type AlertSeverity,
  type AlertType,
  type AppRule,
  type AppRuleStatus,
  type ChildDevice,
  type DowntimeSchedule,
  type GeofenceType,
  type GeofenceZone,
  type LanguageCode,
  type ParentProfile,
  type PlatformType,
  type SafetyAlert,
  type ScheduleMode,
} from '../types';

function clampString(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function ensureParentProfile(
  uid: string,
  displayName: string,
  email: string
): Promise<ParentProfile | null> {
  const path = `parents/${uid}`;
  try {
    const ref = doc(db, 'parents', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as ParentProfile;
    }
    const payload = {
      uid,
      displayName: clampString(displayName || 'Parent', VALIDATION_LIMITS.DISPLAY_NAME_MAX),
      email: clampString(email || 'parent@example.com', 160),
      preferredLang: 'en' as LanguageCode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    const created = await getDoc(ref);
    return created.exists() ? (created.data() as ParentProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateParentLanguage(uid: string, preferredLang: LanguageCode): Promise<void> {
  const path = `parents/${uid}`;
  try {
    await updateDoc(doc(db, 'parents', uid), {
      preferredLang,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeChildren(
  uid: string,
  onData: (children: ChildDevice[]) => void
): Unsubscribe {
  const path = `parents/${uid}/children`;
  const q = query(
    collection(db, 'parents', uid, 'children'),
    where('parentId', '==', uid),
    limit(20)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ChildDevice[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ChildDevice, 'id'>),
      }));
      items.sort((a, b) => a.name.localeCompare(b.name));
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeChildSubcollections(
  uid: string,
  childId: string,
  handlers: {
    onAppRules: (rules: AppRule[]) => void;
    onSchedules: (schedules: DowntimeSchedule[]) => void;
    onGeofences: (zones: GeofenceZone[]) => void;
    onAlerts: (alerts: SafetyAlert[]) => void;
  }
): Unsubscribe {
  const unsubRules = onSnapshot(
    query(
      collection(db, 'parents', uid, 'children', childId, 'appRules'),
      where('parentId', '==', uid),
      limit(50)
    ),
    (snap) => {
      const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppRule, 'id'>) }));
      items.sort((a, b) => b.usedMinutesToday - a.usedMinutesToday);
      handlers.onAppRules(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `parents/${uid}/children/${childId}/appRules`)
  );

  const unsubSchedules = onSnapshot(
    query(
      collection(db, 'parents', uid, 'children', childId, 'schedules'),
      where('parentId', '==', uid),
      limit(25)
    ),
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<DowntimeSchedule, 'id'>),
      }));
      handlers.onSchedules(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `parents/${uid}/children/${childId}/schedules`)
  );

  const unsubZones = onSnapshot(
    query(
      collection(db, 'parents', uid, 'children', childId, 'geofences'),
      where('parentId', '==', uid),
      limit(25)
    ),
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<GeofenceZone, 'id'>),
      }));
      handlers.onGeofences(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `parents/${uid}/children/${childId}/geofences`)
  );

  const unsubAlerts = onSnapshot(
    query(
      collection(db, 'parents', uid, 'children', childId, 'alerts'),
      where('parentId', '==', uid),
      limit(40)
    ),
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SafetyAlert, 'id'>),
      }));
      items.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
      handlers.onAlerts(items);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, `parents/${uid}/children/${childId}/alerts`)
  );

  return () => {
    unsubRules();
    unsubSchedules();
    unsubZones();
    unsubAlerts();
  };
}

export async function toggleChildLock(uid: string, childId: string, isLocked: boolean): Promise<void> {
  const path = `parents/${uid}/children/${childId}`;
  try {
    await updateDoc(doc(db, 'parents', uid, 'children', childId), {
      isLocked,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateChildDailyLimit(
  uid: string,
  childId: string,
  dailyLimitMinutes: number
): Promise<void> {
  const path = `parents/${uid}/children/${childId}`;
  try {
    await updateDoc(doc(db, 'parents', uid, 'children', childId), {
      dailyLimitMinutes: clampNumber(dailyLimitMinutes, 15, 720),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateWebFilters(
  uid: string,
  childId: string,
  webFilterCategories: string[],
  blockedDomains: string[]
): Promise<void> {
  const path = `parents/${uid}/children/${childId}`;
  try {
    await updateDoc(doc(db, 'parents', uid, 'children', childId), {
      webFilterCategories: webFilterCategories
        .map((c) => clampString(c, 50))
        .filter(Boolean)
        .slice(0, VALIDATION_LIMITS.WEB_CATEGORIES_MAX),
      blockedDomains: blockedDomains
        .map((d) => clampString(d.toLowerCase(), 80))
        .filter(Boolean)
        .slice(0, VALIDATION_LIMITS.BLOCKED_DOMAINS_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAppRuleStatus(
  uid: string,
  childId: string,
  ruleId: string,
  status: AppRuleStatus,
  dailyLimitMinutes: number
): Promise<void> {
  const path = `parents/${uid}/children/${childId}/appRules/${ruleId}`;
  try {
    await updateDoc(doc(db, 'parents', uid, 'children', childId, 'appRules', ruleId), {
      status,
      dailyLimitMinutes: clampNumber(dailyLimitMinutes, 0, 720),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createSchedule(
  uid: string,
  childId: string,
  input: {
    title: string;
    startTime: string;
    endTime: string;
    days: string[];
    mode: ScheduleMode;
  }
): Promise<void> {
  const scheduleId = makeId('sched');
  const path = `parents/${uid}/children/${childId}/schedules/${scheduleId}`;
  const startTime = VALIDATION_LIMITS.TIME_PATTERN.test(input.startTime) ? input.startTime : '21:00';
  const endTime = VALIDATION_LIMITS.TIME_PATTERN.test(input.endTime) ? input.endTime : '07:00';
  const safeDays = input.days.length > 0 ? input.days.slice(0, 7).map((d) => clampString(d, 16)) : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  try {
    await setDoc(doc(db, 'parents', uid, 'children', childId, 'schedules', scheduleId), {
      parentId: uid,
      childId,
      title: clampString(input.title || 'Downtime', VALIDATION_LIMITS.SCHEDULE_TITLE_MAX),
      startTime,
      endTime,
      days: safeDays,
      enabled: true,
      mode: input.mode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleScheduleEnabled(
  uid: string,
  childId: string,
  scheduleId: string,
  enabled: boolean
): Promise<void> {
  const path = `parents/${uid}/children/${childId}/schedules/${scheduleId}`;
  try {
    await updateDoc(doc(db, 'parents', uid, 'children', childId, 'schedules', scheduleId), {
      enabled,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSchedule(uid: string, childId: string, scheduleId: string): Promise<void> {
  const path = `parents/${uid}/children/${childId}/schedules/${scheduleId}`;
  try {
    await deleteDoc(doc(db, 'parents', uid, 'children', childId, 'schedules', scheduleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createGeofence(
  uid: string,
  childId: string,
  input: {
    name: string;
    lat: number;
    lng: number;
    radiusMeters: number;
    notifyEnter: boolean;
    notifyExit: boolean;
    zoneType: GeofenceType;
  }
): Promise<void> {
  const zoneId = makeId('zone');
  const path = `parents/${uid}/children/${childId}/geofences/${zoneId}`;
  try {
    await setDoc(doc(db, 'parents', uid, 'children', childId, 'geofences', zoneId), {
      parentId: uid,
      childId,
      name: clampString(input.name || 'Safe Zone', VALIDATION_LIMITS.ZONE_NAME_MAX),
      lat: clampNumber(input.lat, -90, 90),
      lng: clampNumber(input.lng, -180, 180),
      radiusMeters: clampNumber(input.radiusMeters, 50, 5000),
      notifyEnter: Boolean(input.notifyEnter),
      notifyExit: Boolean(input.notifyExit),
      zoneType: input.zoneType,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteGeofence(uid: string, childId: string, zoneId: string): Promise<void> {
  const path = `parents/${uid}/children/${childId}/geofences/${zoneId}`;
  try {
    await deleteDoc(doc(db, 'parents', uid, 'children', childId, 'geofences', zoneId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createSafetyAlert(
  uid: string,
  childId: string,
  input: {
    type: AlertType;
    severity: AlertSeverity;
    title: string;
    detail: string;
    appName?: string;
  }
): Promise<void> {
  const alertId = makeId('alert');
  const path = `parents/${uid}/children/${childId}/alerts/${alertId}`;
  try {
    await setDoc(doc(db, 'parents', uid, 'children', childId, 'alerts', alertId), {
      parentId: uid,
      childId,
      type: input.type,
      severity: input.severity,
      title: clampString(input.title, VALIDATION_LIMITS.ALERT_TITLE_MAX),
      detail: clampString(input.detail, VALIDATION_LIMITS.ALERT_DETAIL_MAX),
      appName: clampString(input.appName || '', VALIDATION_LIMITS.APP_NAME_MAX),
      resolved: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function resolveSafetyAlert(
  uid: string,
  childId: string,
  alertId: string
): Promise<void> {
  const path = `parents/${uid}/children/${childId}/alerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'parents', uid, 'children', childId, 'alerts', alertId), {
      resolved: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function simulateChildAction(
  uid: string,
  childId: string,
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
): Promise<void> {
  const path = `parents/${uid}/children/${childId}`;
  try {
    const cleanUpdates: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.usedMinutesToday !== undefined) {
      cleanUpdates.usedMinutesToday = clampNumber(updates.usedMinutesToday, 0, 1440);
    }
    if (updates.batteryPercent !== undefined) {
      cleanUpdates.batteryPercent = clampNumber(updates.batteryPercent, 0, 100);
    }
    if (updates.activeApp !== undefined) {
      cleanUpdates.activeApp = clampString(updates.activeApp, 60);
    }
    if (updates.activeScreenTitle !== undefined) {
      cleanUpdates.activeScreenTitle = clampString(updates.activeScreenTitle, 80);
    }
    if (updates.locationLat !== undefined) {
      cleanUpdates.locationLat = clampNumber(updates.locationLat, -90, 90);
    }
    if (updates.locationLng !== undefined) {
      cleanUpdates.locationLng = clampNumber(updates.locationLng, -180, 180);
    }
    if (updates.locationLabel !== undefined) {
      cleanUpdates.locationLabel = clampString(updates.locationLabel, 80);
    }
    if (updates.currentZone !== undefined) {
      cleanUpdates.currentZone = clampString(updates.currentZone, 60);
    }

    await updateDoc(doc(db, 'parents', uid, 'children', childId), cleanUpdates);

    if (ruleUsageUpdate) {
      await updateDoc(
        doc(db, 'parents', uid, 'children', childId, 'appRules', ruleUsageUpdate.ruleId),
        {
          usedMinutesToday: clampNumber(ruleUsageUpdate.usedMinutesToday, 0, 1440),
          updatedAt: serverTimestamp(),
        }
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function pairNewChildDevice(
  uid: string,
  input: {
    name: string;
    age: number;
    deviceName: string;
    platform: PlatformType;
    avatarUrl: string;
    pairingCode: string;
  }
): Promise<string> {
  const childId = makeId('child');
  const path = `parents/${uid}/children/${childId}`;
  const pairingCode = VALIDATION_LIMITS.PAIRING_CODE_PATTERN.test(input.pairingCode)
    ? input.pairingCode
    : String(Math.floor(100000 + Math.random() * 900000));

  try {
    const batch = writeBatch(db);
    const childRef = doc(db, 'parents', uid, 'children', childId);
    batch.set(childRef, {
      parentId: uid,
      name: clampString(input.name || 'Child', VALIDATION_LIMITS.CHILD_NAME_MAX),
      age: clampNumber(input.age, 3, 18),
      deviceName: clampString(input.deviceName || 'Android Phone', VALIDATION_LIMITS.DEVICE_NAME_MAX),
      platform: input.platform,
      avatarUrl: clampString(input.avatarUrl, 300),
      pairingCode,
      isLocked: false,
      dailyLimitMinutes: 180,
      usedMinutesToday: 42,
      batteryPercent: 88,
      activeApp: 'Khan Academy',
      activeScreenTitle: 'Algebra Foundations · Practice',
      locationLat: 24.7136,
      locationLng: 46.6753,
      locationLabel: 'Home · Al-Olaya District',
      currentZone: 'Home',
      webFilterCategories: ['adult', 'gambling', 'violence'],
      blockedDomains: ['unverified-stream.example'],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const starterApps = [
      { id: 'app_youtube', appName: 'YouTube', packageId: 'com.google.android.youtube', category: 'video', status: 'limited', dailyLimitMinutes: 45, usedMinutesToday: 24 },
      { id: 'app_tiktok', appName: 'TikTok', packageId: 'com.zhiliaoapp.musically', category: 'social', status: 'blocked', dailyLimitMinutes: 0, usedMinutesToday: 0 },
      { id: 'app_whatsapp', appName: 'WhatsApp', packageId: 'com.whatsapp', category: 'messaging', status: 'allowed', dailyLimitMinutes: 90, usedMinutesToday: 12 },
      { id: 'app_khan', appName: 'Khan Academy', packageId: 'org.khanacademy.android', category: 'education', status: 'allowed', dailyLimitMinutes: 180, usedMinutesToday: 34 },
      { id: 'app_roblox', appName: 'Roblox', packageId: 'com.roblox.client', category: 'games', status: 'limited', dailyLimitMinutes: 30, usedMinutesToday: 18 },
    ];

    for (const app of starterApps) {
      batch.set(doc(db, 'parents', uid, 'children', childId, 'appRules', app.id), {
        parentId: uid,
        childId,
        appName: app.appName,
        packageId: app.packageId,
        category: app.category,
        status: app.status,
        dailyLimitMinutes: app.dailyLimitMinutes,
        usedMinutesToday: app.usedMinutesToday,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'parents', uid, 'children', childId, 'schedules', 'sched_bedtime'), {
      parentId: uid,
      childId,
      title: 'Bedtime Rest',
      startTime: '21:00',
      endTime: '07:00',
      days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      enabled: true,
      mode: 'bedtime',
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'parents', uid, 'children', childId, 'geofences', 'zone_home'), {
      parentId: uid,
      childId,
      name: 'Home',
      lat: 24.7136,
      lng: 46.6753,
      radiusMeters: 250,
      notifyEnter: true,
      notifyExit: true,
      zoneType: 'home',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return childId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedSampleFamily(uid: string): Promise<void> {
  const path = `parents/${uid}/children`;
  try {
    const batch = writeBatch(db);
    const laylaId = 'child_layla';
    const omarId = 'child_omar';

    batch.set(doc(db, 'parents', uid, 'children', laylaId), {
      parentId: uid,
      name: 'Layla',
      age: 11,
      deviceName: 'Pixel 8a',
      platform: 'android',
      avatarUrl: '/src/assets/images/avatar_child_layla_1797276440299.jpg',
      pairingCode: '482910',
      isLocked: false,
      dailyLimitMinutes: 180,
      usedMinutesToday: 118,
      batteryPercent: 82,
      activeApp: 'Khan Academy',
      activeScreenTitle: 'Geometry Practice · Unit 4',
      locationLat: 24.7192,
      locationLng: 46.6815,
      locationLabel: 'Al-Noor Academy · North Wing',
      currentZone: 'Al-Noor Academy',
      webFilterCategories: ['adult', 'gambling', 'violence', 'social_unverified'],
      blockedDomains: ['random-chat.example', 'clickbait-games.example'],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const laylaApps = [
      { id: 'app_youtube', appName: 'YouTube', packageId: 'com.google.android.youtube', category: 'video', status: 'limited', dailyLimitMinutes: 45, usedMinutesToday: 38 },
      { id: 'app_tiktok', appName: 'TikTok', packageId: 'com.zhiliaoapp.musically', category: 'social', status: 'blocked', dailyLimitMinutes: 0, usedMinutesToday: 0 },
      { id: 'app_whatsapp', appName: 'WhatsApp', packageId: 'com.whatsapp', category: 'messaging', status: 'allowed', dailyLimitMinutes: 60, usedMinutesToday: 22 },
      { id: 'app_khan', appName: 'Khan Academy', packageId: 'org.khanacademy.android', category: 'education', status: 'allowed', dailyLimitMinutes: 240, usedMinutesToday: 40 },
      { id: 'app_roblox', appName: 'Roblox', packageId: 'com.roblox.client', category: 'games', status: 'limited', dailyLimitMinutes: 30, usedMinutesToday: 18 },
      { id: 'app_chrome', appName: 'Chrome Browser', packageId: 'com.android.chrome', category: 'browser', status: 'allowed', dailyLimitMinutes: 90, usedMinutesToday: 15 },
    ];
    for (const app of laylaApps) {
      batch.set(doc(db, 'parents', uid, 'children', laylaId, 'appRules', app.id), {
        parentId: uid,
        childId: laylaId,
        appName: app.appName,
        packageId: app.packageId,
        category: app.category,
        status: app.status,
        dailyLimitMinutes: app.dailyLimitMinutes,
        usedMinutesToday: app.usedMinutesToday,
        updatedAt: serverTimestamp(),
      });
    }

    const laylaSchedules = [
      { id: 'sched_school', title: 'School Focus Hours', startTime: '07:30', endTime: '14:30', days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'], enabled: true, mode: 'school' },
      { id: 'sched_bedtime', title: 'Bedtime Lock', startTime: '21:00', endTime: '06:30', days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], enabled: true, mode: 'bedtime' },
    ];
    for (const s of laylaSchedules) {
      batch.set(doc(db, 'parents', uid, 'children', laylaId, 'schedules', s.id), {
        parentId: uid,
        childId: laylaId,
        title: s.title,
        startTime: s.startTime,
        endTime: s.endTime,
        days: s.days,
        enabled: s.enabled,
        mode: s.mode,
        updatedAt: serverTimestamp(),
      });
    }

    const laylaZones = [
      { id: 'zone_home', name: 'Home', lat: 24.7136, lng: 46.6753, radiusMeters: 250, notifyEnter: true, notifyExit: true, zoneType: 'home' },
      { id: 'zone_school', name: 'Al-Noor Academy', lat: 24.7192, lng: 46.6815, radiusMeters: 300, notifyEnter: true, notifyExit: true, zoneType: 'school' },
      { id: 'zone_park', name: 'Neighborhood Park', lat: 24.7105, lng: 46.6838, radiusMeters: 220, notifyEnter: true, notifyExit: true, zoneType: 'park' },
    ];
    for (const z of laylaZones) {
      batch.set(doc(db, 'parents', uid, 'children', laylaId, 'geofences', z.id), {
        parentId: uid,
        childId: laylaId,
        name: z.name,
        lat: z.lat,
        lng: z.lng,
        radiusMeters: z.radiusMeters,
        notifyEnter: z.notifyEnter,
        notifyExit: z.notifyExit,
        zoneType: z.zoneType,
        updatedAt: serverTimestamp(),
      });
    }

    const laylaAlerts = [
      {
        id: 'alert_1',
        type: 'app_blocked',
        severity: 'warning',
        title: 'Blocked launch attempt: TikTok',
        detail: 'Child attempted to open TikTok during School Focus Hours.',
        appName: 'TikTok',
        resolved: false,
      },
      {
        id: 'alert_2',
        type: 'geofence_enter',
        severity: 'info',
        title: 'Arrived at Al-Noor Academy',
        detail: 'Entered Safe Zone "Al-Noor Academy" (300m radius).',
        appName: '',
        resolved: false,
      },
      {
        id: 'alert_3',
        type: 'social_flag',
        severity: 'critical',
        title: 'Synced WhatsApp message from unknown contact',
        detail: 'Notification preview flagged unfamiliar number in group invite.',
        appName: 'WhatsApp',
        resolved: false,
      },
    ];
    for (const a of laylaAlerts) {
      batch.set(doc(db, 'parents', uid, 'children', laylaId, 'alerts', a.id), {
        parentId: uid,
        childId: laylaId,
        type: a.type,
        severity: a.severity,
        title: a.title,
        detail: a.detail,
        appName: a.appName,
        resolved: a.resolved,
        createdAt: serverTimestamp(),
      });
    }

    // Second child: Omar
    batch.set(doc(db, 'parents', uid, 'children', omarId), {
      parentId: uid,
      name: 'Omar',
      age: 9,
      deviceName: 'Galaxy Tab A9',
      platform: 'android',
      avatarUrl: '/src/assets/images/avatar_child_omar_1797276442164.jpg',
      pairingCode: '739204',
      isLocked: false,
      dailyLimitMinutes: 120,
      usedMinutesToday: 64,
      batteryPercent: 91,
      activeApp: 'Minecraft',
      activeScreenTitle: 'Creative World · Offline',
      locationLat: 24.7136,
      locationLng: 46.6753,
      locationLabel: 'Home · Study Desk',
      currentZone: 'Home',
      webFilterCategories: ['adult', 'gambling', 'violence', 'social_unverified'],
      blockedDomains: ['random-chat.example'],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const omarApps = [
      { id: 'app_minecraft', appName: 'Minecraft', packageId: 'com.mojang.minecraftpe', category: 'games', status: 'limited', dailyLimitMinutes: 45, usedMinutesToday: 32 },
      { id: 'app_youtube_kids', appName: 'YouTube Kids', packageId: 'com.google.android.apps.youtube.kids', category: 'video', status: 'allowed', dailyLimitMinutes: 60, usedMinutesToday: 22 },
      { id: 'app_duolingo', appName: 'Duolingo', packageId: 'com.duolingo', category: 'education', status: 'allowed', dailyLimitMinutes: 120, usedMinutesToday: 10 },
      { id: 'app_tiktok', appName: 'TikTok', packageId: 'com.zhiliaoapp.musically', category: 'social', status: 'blocked', dailyLimitMinutes: 0, usedMinutesToday: 0 },
    ];
    for (const app of omarApps) {
      batch.set(doc(db, 'parents', uid, 'children', omarId, 'appRules', app.id), {
        parentId: uid,
        childId: omarId,
        appName: app.appName,
        packageId: app.packageId,
        category: app.category,
        status: app.status,
        dailyLimitMinutes: app.dailyLimitMinutes,
        usedMinutesToday: app.usedMinutesToday,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'parents', uid, 'children', omarId, 'geofences', 'zone_home'), {
      parentId: uid,
      childId: omarId,
      name: 'Home',
      lat: 24.7136,
      lng: 46.6753,
      radiusMeters: 250,
      notifyEnter: true,
      notifyExit: true,
      zoneType: 'home',
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'parents', uid, 'children', omarId, 'schedules', 'sched_bedtime'), {
      parentId: uid,
      childId: omarId,
      title: 'Early Bedtime',
      startTime: '20:30',
      endTime: '06:30',
      days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
      enabled: true,
      mode: 'bedtime',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
