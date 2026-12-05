# J.A.R.V.I.S Firestore Security Specification

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`settings`, `messages`, `todos`, `notes`, `reminders`) MUST carry `uid == request.auth.uid == userId` and a valid alphanumeric/underscore/hyphen document ID (`<= 128` chars).
2. Write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. Every subcollection write validates parent user document existence (`/users/$(userId)`) via the Master Gate check.
4. No shadow/extra keys are permitted on create (`keys().hasAll(...) && keys().hasOnly(...)`) or update (`affectedKeys().hasOnly(...)`).
5. `createdAt` and `uid` are immutable after creation; `createdAt` and `updatedAt` MUST equal `request.time`.
6. Every `allow list` check explicitly enforces `resource.data.uid == request.auth.uid` on the queried resource without delegating security to the client.

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated read/write to `/users/uid1`.
2. Unverified email (`email_verified: false`) create on `/users/uid1/todos/t1`.
3. Cross-user access: `uid2` reading `/users/uid1/messages/m1`.
4. Identity spoofing on create: `uid1` writing `{ uid: "uid2", ... }` inside `/users/uid1/notes/n1`.
5. Ghost/shadow field injection: `{ uid: "uid1", text: "hi", done: false, isAdmin: true, ... }`.
6. Oversized string DoS (`content` > 20,000 chars or `text` > 500 chars).
7. Malformed document ID poisoning (`150`-char ID or path characters).
8. Client-spoofed timestamp (`createdAt` or `updatedAt` != `request.time`).
9. Mutating immutable `uid` or `createdAt` on update.
10. Invalid enum value (`voiceGender: "robot"`, `language: "klingon"`, `humorLevel: "extreme"`).
11. Orphaned subcollection write when `/users/{userId}` does not exist.
12. Cross-user collection list query without matching `uid`.
