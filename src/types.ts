import type { Timestamp } from 'firebase/firestore';

export type LanguageCode = 'en' | 'ar';
export type PlatformType = 'android' | 'ios' | 'ipados';
export type AppCategory = 'social' | 'video' | 'games' | 'education' | 'browser' | 'messaging';
export type AppRuleStatus = 'allowed' | 'limited' | 'blocked';
export type ScheduleMode = 'bedtime' | 'school' | 'homework' | 'custom';
export type GeofenceType = 'home' | 'school' | 'park' | 'custom';
export type AlertType =
  | 'app_blocked'
  | 'geofence_exit'
  | 'geofence_enter'
  | 'social_flag'
  | 'sos'
  | 'snapshot'
  | 'audio_monitor';
export type AlertSeverity = 'critical' | 'warning' | 'info';

export const VALIDATION_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  PAIRING_CODE_PATTERN: /^[0-9]{6}$/,
  TIME_PATTERN: /^([01][0-9]|2[0-3]):[0-5][0-9]$/,
  DISPLAY_NAME_MAX: 80,
  CHILD_NAME_MAX: 50,
  DEVICE_NAME_MAX: 60,
  APP_NAME_MAX: 50,
  PACKAGE_ID_MAX: 80,
  SCHEDULE_TITLE_MAX: 50,
  ZONE_NAME_MAX: 50,
  ALERT_TITLE_MAX: 100,
  ALERT_DETAIL_MAX: 300,
  WEB_CATEGORIES_MAX: 10,
  BLOCKED_DOMAINS_MAX: 20,
} as const;

export interface ParentProfile {
  uid: string;
  displayName: string;
  email: string;
  preferredLang: LanguageCode;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface ChildDevice {
  id: string;
  parentId: string;
  name: string;
  age: number;
  deviceName: string;
  platform: PlatformType;
  avatarUrl: string;
  pairingCode: string;
  isLocked: boolean;
  dailyLimitMinutes: number;
  usedMinutesToday: number;
  batteryPercent: number;
  activeApp: string;
  activeScreenTitle: string;
  locationLat: number;
  locationLng: number;
  locationLabel: string;
  currentZone: string;
  webFilterCategories: string[];
  blockedDomains: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface AppRule {
  id: string;
  parentId: string;
  childId: string;
  appName: string;
  packageId: string;
  category: AppCategory;
  status: AppRuleStatus;
  dailyLimitMinutes: number;
  usedMinutesToday: number;
  updatedAt: Timestamp;
}

export interface DowntimeSchedule {
  id: string;
  parentId: string;
  childId: string;
  title: string;
  startTime: string;
  endTime: string;
  days: string[];
  enabled: boolean;
  mode: ScheduleMode;
  updatedAt: Timestamp;
}

export interface GeofenceZone {
  id: string;
  parentId: string;
  childId: string;
  name: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  notifyEnter: boolean;
  notifyExit: boolean;
  zoneType: GeofenceType;
  updatedAt: Timestamp;
}

export interface SafetyAlert {
  id: string;
  parentId: string;
  childId: string;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  detail: string;
  appName: string;
  resolved: boolean;
  createdAt: Timestamp;
}
