# Snowdrift Lane — Security Specification

## 1. Data Invariants
1. **UserProgress (`/users/{userId}`)**: A player progression document can only be created, read, updated, or deleted by the verified authenticated user whose `request.auth.uid == userId` and `data.ownerId == request.auth.uid`. `createdAt` and `ownerId` are immutable after creation, and `createdAt`/`updatedAt` must match server `request.time`. All companion, pet, streak, festival claim, cosmetic variant, and unlocked seed arrays are strictly bounded in size and constrained to known allowlists/length bounds, `blizzardIntensity` is constrained to `[0.2, 2.0]`, and `worldTheme`, `radioStation`, `tempCosmeticReward`, `dailyChallengeDoneDate`, `tempCosmeticExpiresDate`, and `adsWatchedCount` are validated against enum allowlists and non-negative bounds. No PII (email, phone, address) is stored.
2. **RunHistoryEntry (`/users/{userId}/runs/{runId}`)**: A historical run document belongs strictly to its parent user (`get(/databases/$(database)/documents/users/$(userId)).data.ownerId == request.auth.uid` and `data.ownerId == request.auth.uid`). Runs are append-only/deletable by owner with server `createdAt == request.time`.
3. **LeaderboardEntry (`/leaderboard/{entryId}`)**: Public leaderboard entries are keyed by `entryId == request.auth.uid`. Only entries with `isPublic == true` are listable globally, and only the verified owner can create, update, or delete their own entry.
4. **GlobalEventProgress (`/events/{eventId}`)**: Publicly readable single-doc seasonal goal (`winter_harvest_2026`, `allow list: if false`). Only verified signed-in users may contribute monotonic non-negative snow-cleared increments (`<= 25000` per batch) with `updatedAt == request.time`. `eventId` and `goalSnow` are immutable after initialization, and deletion is forbidden.
5. **DailyLeaderboardEntry (`/daily_leaderboard/{entryId}`)**: Public daily competitive score entries keyed strictly by `entryId == data.dateKey + '_' + request.auth.uid` (where `dateKey` matches `YYYY-MM-DD`). Only entries with `isPublic == true` and a valid string `dateKey` are listable globally. `ownerId`, `dateKey`, and `createdAt` are immutable after creation; only the verified owner may create, update (with monotonic `dailyScore >= existing().dailyScore`), or delete their own entry.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Write**: Writing to `/users/userA` or `/daily_leaderboard/2026-12-18_userA` with `request.auth == null`.
2. **Identity Spoofing on Create**: User B creating `/users/userB` or `/daily_leaderboard/2026-12-18_userB` with `ownerId: "userA"`.
3. **Cross-User Path Escalation**: User B creating or reading `/users/userA`, or creating `/daily_leaderboard/2026-12-18_userA`.
4. **Shadow / Ghost Field Injection**: Creating `/users/userA` or `/daily_leaderboard/2026-12-18_userA` with an unexpected `isAdmin: true` field.
5. **Unverified Email Write**: Authenticated user with `email_verified: false` attempting to write `/users/userA`, `/daily_leaderboard/2026-12-18_userA`, or `/events/winter_harvest_2026`.
6. **Immutable Field Tampering**: Updating `/users/userA` to change `createdAt` or `ownerId`, changing `dateKey` on `/daily_leaderboard/{entryId}`, or changing `goalSnow` on `/events/winter_harvest_2026`.
7. **Client Timestamp Spoofing**: Creating `/users/userA` or `/daily_leaderboard/{entryId}` with a client-supplied past/future `createdAt` instead of `request.time`.
8. **Out-of-Bounds / Negative Currency or Multiplier**: Updating `/users/userA` with `snowflakes: -500`, `streakMultiplier: 99`, or `bladeLevel: 999`.
9. **Resource Poisoning / Unbounded Array Injection**: Injecting a 100-item array into `unlockedPets` or `claimedFestivalIds`, or creating `/users/userA/runs/../../bad_id`.
10. **Orphaned Subcollection Write**: Creating `/users/userA/runs/run1` when parent `/users/userA` does not exist or belongs to someone else.
11. **Blanket Enumeration**: Listing `/leaderboard` or `/daily_leaderboard` without `isPublic == true` constraint on `resource.data`, or listing `/events`.
12. **Counter Rollback / Spike**: Decrementing `totalSnowCleared` on `/events/winter_harvest_2026`, jumping it by `+1000000` in one write, or rolling back `dailyScore` on `/daily_leaderboard/{entryId}`.
