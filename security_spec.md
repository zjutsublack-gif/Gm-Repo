# Firestore Security Specification

## 1. Data Invariants
1. Every document ID (`userId`, `sessionId`) must be a string of length 1..128 matching `^[a-zA-Z0-9_\-]+$`.
2. Users cannot self-assign `role: "admin"` or `status: "active"` during registration unless their verified token matches the bootstrapped Super Admin email (`zjutsublack@gmail.com` with `email_verified == true`).
3. Users cannot escalate `role` or change their own `status` via `update`. Only `isAdmin()` may modify `status` or `role`.
4. All authenticated writes require `request.auth.token.email_verified == true`.
5. PII (`users/{userId}`) is strictly isolated to `isOwner(userId) || isAdmin()`, and `list` on `/users` is strictly restricted to `isAdmin()`.
6. Subcollection `/users/{userId}/sessions/{sessionId}` enforces the Master Gate `isActiveUser(userId)` so blocked or pending users immediately lose all session read/write capabilities.
7. Timestamps (`createdAt`, `updatedAt`, `lastLoginAt`) must equal `request.time` on creation/update, and `createdAt` / `uid` / `ownerId` / `email` are immutable after creation.

## 2. Dirty Dozen Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Self-Admin Registration**: New user creates `/users/{uid}` with `{ role: "admin", status: "active" }`.
2. **Self-Approval Status Bypass**: New user creates `/users/{uid}` with `{ role: "user", status: "active" }`.
3. **Shadow Ghost Field**: User creates `/users/{uid}` with `{ ..., isVerifiedAdmin: true }`.
4. **Role Escalation Update**: Approved user updates `/users/{uid}` changing `role` from `"user"` to `"admin"`.
5. **Unblock Self Attack**: Blocked user updates `/users/{uid}` changing `status` from `"blocked"` to `"active"`.
6. **PII Cross-User Read**: Regular user A calls `get` on `/users/{userB}` or `list` on `/users`.
7. **Unverified Email Spoofing**: User with `email: "zjutsublack@gmail.com"` and `email_verified: false` tries to read/write `/users` or `/admins`.
8. **Blocked User Session Write**: Blocked user tries to `create` `/users/{uid}/sessions/{sessionId}`.
9. **Client Timestamp Forgery**: User creates `/users/{uid}` with backdated `createdAt`.
10. **Immutable Owner Swap**: User updates `/users/{uid}/sessions/{sid}` changing `ownerId` to another UID.
11. **ID Poisoning**: Attacker writes `/users/{uid}/sessions/{1500-char-invalid-id}`.
12. **Unbounded Array Injection**: User creates session with 51 keywords in `keywords` array.
