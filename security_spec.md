# Security Specification: SafeNest Parental Control

## 1. Data Invariants
1. **Strict Parent Isolation**: Every collection lives under `/parents/{parentId}`. Only the authenticated, email-verified user whose `request.auth.uid == parentId` may read or write any document in their family tree.
2. **PII Containment**: Parent email and profile data live strictly at `/parents/{parentId}` and are readable/writable only by `request.auth.uid == parentId` (no blanket `isSignedIn()` reads).
3. **Referential Integrity (Master Gate)**:
   - A `ChildDevice` at `/parents/{parentId}/children/{childId}` cannot be created unless `/parents/{parentId}` exists and `incoming().parentId == request.auth.uid`.
   - Subcollection items (`appRules`, `schedules`, `geofences`, `alerts`) cannot be created unless their parent `ChildDevice` document exists and `incoming().parentId == request.auth.uid` and `incoming().childId == childId`.
4. **Immutable Ownership & Creation Timestamps**: `uid`, `parentId`, `childId`, and `createdAt` can never be reassigned after creation; `createdAt` and `updatedAt` must equal `request.time`.
5. **Strict Key & Size Governance**: Every write uses `keys().hasAll(...)` and `keys().hasOnly(...)` on create, `affectedKeys().hasOnly(...)` on update, bounded strings/numbers, and bounded arrays (`webFilterCategories.size() <= 10`, `blockedDomains.size() <= 20`, `days.size() <= 7`).
6. **Terminal State Locking**: Once a `SafetyAlert` has `resolved == true`, it cannot be reopened or mutated (only deleted or left archived).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Cross-Tenant Read**: User B attempts `get(/parents/userA/children/child1)` -> `PERMISSION_DENIED`.
2. **Cross-Tenant List Scraping**: User B runs `collectionGroup` or `list(/parents/userA/children)` -> `PERMISSION_DENIED`.
3. **Identity Spoofing on Create**: User A creates `/parents/userA/children/child1` with `parentId: "userB"` -> `PERMISSION_DENIED`.
4. **Shadow Ghost Field Injection**: User A creates `/parents/userA` with extra field `isAdmin: true` -> `PERMISSION_DENIED`.
5. **Unverified Email Bypass**: User with `email_verified: false` attempts write on `/parents/userA/children/child1` -> `PERMISSION_DENIED`.
6. **ID Poisoning**: User A attempts write to `/parents/userA/children/../../../evil` or 200-char ID -> `PERMISSION_DENIED`.
7. **Timestamp Forgery**: User A creates `ChildDevice` with backdated `createdAt` != `request.time` -> `PERMISSION_DENIED`.
8. **Immutable Owner Mutation**: User A updates `ChildDevice.parentId` or `createdAt` -> `PERMISSION_DENIED`.
9. **Value Type Poisoning**: User A updates `ChildDevice.dailyLimitMinutes` to `"unlimited"` or `-50` -> `PERMISSION_DENIED`.
10. **Array Exhaustion**: User A updates `ChildDevice.blockedDomains` with 25 entries (>20 limit) -> `PERMISSION_DENIED`.
11. **Orphaned Subcollection Write**: User A creates `appRules/rule1` under a non-existent `childId` -> `PERMISSION_DENIED`.
12. **Terminal Alert Reopening**: User A updates a `SafetyAlert` where `existing().resolved == true` back to `resolved: false` -> `PERMISSION_DENIED`.
