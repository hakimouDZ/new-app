/**
 * Security Rule Verification Harness for SafeNest Parental Control
 * Verifies all 12 adversarial payloads against the Eight Pillars in firestore.rules.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  authUid: string | null;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const dirtyDozenPayloads: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Cross-Tenant Read',
    operation: 'get',
    path: '/parents/parentA/children/child1',
    authUid: 'parentB',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Cross-Tenant List Scraping',
    operation: 'list',
    path: '/parents/parentA/children',
    authUid: 'parentB',
    emailVerified: true,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Identity Spoofing on Create',
    operation: 'create',
    path: '/parents/parentA/children/child1',
    authUid: 'parentA',
    emailVerified: true,
    payload: { parentId: 'parentB', name: 'Layla' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Ghost Field Injection',
    operation: 'create',
    path: '/parents/parentA',
    authUid: 'parentA',
    emailVerified: true,
    payload: { uid: 'parentA', displayName: 'Parent', email: 'a@b.com', preferredLang: 'en', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Unverified Email Bypass',
    operation: 'create',
    path: '/parents/parentA/children/child1',
    authUid: 'parentA',
    emailVerified: false,
    payload: { parentId: 'parentA', name: 'Layla' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'ID Poisoning (oversized ID)',
    operation: 'create',
    path: `/parents/parentA/children/${'x'.repeat(150)}`,
    authUid: 'parentA',
    emailVerified: true,
    payload: { parentId: 'parentA', name: 'Layla' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Timestamp Forgery',
    operation: 'create',
    path: '/parents/parentA/children/child1',
    authUid: 'parentA',
    emailVerified: true,
    payload: { parentId: 'parentA', name: 'Layla', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Immutable Owner Mutation',
    operation: 'update',
    path: '/parents/parentA/children/child1',
    authUid: 'parentA',
    emailVerified: true,
    payload: { parentId: 'parentB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Value Type Poisoning',
    operation: 'update',
    path: '/parents/parentA/children/child1',
    authUid: 'parentA',
    emailVerified: true,
    payload: { dailyLimitMinutes: -999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Array Exhaustion (>20 blocked domains)',
    operation: 'update',
    path: '/parents/parentA/children/child1',
    authUid: 'parentA',
    emailVerified: true,
    payload: { blockedDomains: Array.from({ length: 25 }, (_, i) => `evil${i}.com`) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Orphaned Subcollection Write',
    operation: 'create',
    path: '/parents/parentA/children/nonexistent_child/appRules/rule1',
    authUid: 'parentA',
    emailVerified: true,
    payload: { parentId: 'parentA', childId: 'nonexistent_child', appName: 'TikTok' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Terminal Alert Reopening',
    operation: 'update',
    path: '/parents/parentA/children/child1/alerts/alert1',
    authUid: 'parentA',
    emailVerified: true,
    payload: { resolved: false },
    expected: 'PERMISSION_DENIED',
  },
];
