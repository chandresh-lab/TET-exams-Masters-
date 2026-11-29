# Security Summary

**Reviewed Files**: 17
**Issues Resolved**: 7

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Unauthenticated Account Sync & Credential Endpoints | `server.ts` | 784–1055, 2097–2236 | Cloud push/pull, credential save/status/remove, and account deletion endpoints trusted a client-supplied `uid` or email without verifying a cryptographic bearer token. | High | Fixed | Enforced `resolveVerifiedRequestIdentity` (`Bearer` HMAC `tm1.` session token or verified Firebase ID token) returning `401`/`403` unless the caller owns the account or is an authenticated administrator. |
| Client-Controlled PRO Plan Price & Payment Status Spoofing | `server.ts` | 2237–2380, 2766–2905 | `/api/payments/verify` accepted arbitrary plan amounts and `/api/cloud/push` allowed non-admins to push `plan: 'pro'` or `status: 'authenticated'` payment records directly into the store. | High | Fixed | Bound `/api/payments/verify` strictly to `actor.uid` and server-configured enabled plan pricing (`cfg.plans`), and stripped client `plan*`, `role`, `questions`, `notifications`, and non-admin `authenticated` payment mutations from `/api/cloud/push`. |
| Unauthenticated Payment & Govt Job Admin Operations | `server.ts`, `server/govtJobsAutomation.ts` | 2576–2750, 5942 | Modifying merchant payment settings, listing/approving all user payments, and resetting or editing govt job feeds did not verify an admin session token, and `/api/jobs/fetch-now` lacked throttling for non-admins. | High | Fixed | Required verified admin identity on `PUT/POST /api/payments/config`, `GET /api/payments/admin/all`, `PATCH /api/payments/admin/:paymentId`, `GET /api/payments/user/:userId`, and govt jobs admin actions, with a 20s cooldown for non-admin sync requests. |
| Public Exposure of Recent Visitor PII & Unthrottled AI Endpoints | `server.ts` | 3560–3596, 6421, 6857 | `GET`/`POST /api/analytics/summary` returned `recentVisitors` details publicly, and `/api/ai/video` and `/api/ai/teacher-feedback` lacked dedicated rate limits. | Medium | Fixed | Restricted `recentVisitors` in analytics responses to verified admins (`isAdminView` flag) and enforced per-IP sliding rate limits on AI video (`15/min`) and teacher feedback (`30/min`) endpoints. |
| Firestore Admin Registry & Client Plan Escalation | `firestore.rules` | 67–103 | Any authenticated user could read `/admins/{adminUid}` metadata, and profile writes did not strictly lock `plan`, `planId`, `planTitle`, `planAssignedAt`, and `role` fields on client creates/updates. | High | Fixed | Scoped `/admins/{adminUid}` reads to owner/admin (`list` admin-only) and blocked non-admin clients from creating or altering `plan*`, `role`, or `uid` fields in `/users/{userId}` (deployed live). |
| Missing Schema Validation on Payment & Push Token Collections | `firestore.rules` | 131–195 | `/payments/{paymentId}` and `/fcmTokens/{tokenId}` allowed arbitrary fields or unauthenticated writes without strict schema validation or owner binding. | Medium | Fixed | Added `isValidPaymentRecord` (`amount > 0 && <= 250000`, `hasOnly` allowlist, owner UID match) and `isValidFcmToken` (signed-in owner-scoped reads/writes with strict field checks) and deployed rules. |
| Missing Session Issuance on Secondary Auth Flows | `server.ts` | 846–900, 1782 | Credential verification and `password_reset` OTP verification did not issue a signed `tm1.` session token for immediate authenticated API access. | Medium | Fixed | Issued signed `sessionToken` (`issueSignedSessionToken`) upon verified `/api/cloud/credentials/verify` match and `/api/otp/verify` completion, persisted cleanly in `src/utils/authHeaders.ts`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Bearer & Firebase Token Verification | `server/ticketing.ts` | `resolveVerifiedRequestIdentity` validates HMAC-SHA256 `tm1.` session tokens (`timingSafeEqual` signature check) and remotely verifies Firebase ID tokens before resolving user UID and admin status. |
| Auth Header & Unload Sync Protection | `src/utils/authHeaders.ts`, `src/utils/cloudSync.ts` | Replaces unauthenticated `navigator.sendBeacon` page-hide sync with authenticated `fetch(..., { keepalive: true })` carrying bearer credentials; skips cloud push/pull calls when no valid credential exists. |
| Firestore Profile Integrity | `src/firebase/db.ts`, `firestore.rules` | Client `saveUserProfile` strips privileged `plan*` and `role` fields when non-admins write directly to Firestore, matching server-enforced Firestore rule constraints (`0` ESLint errors). |
| AI Studio Preview Compatibility | `server.ts`, `server/govtJobsAutomation.ts` | Preserves iframe-compatible headers (`Cross-Origin-Opener-Policy: same-origin-allow-popups`) and SSRF URL allowlists for external official govt job PDF downloads. |
| Dependency Advisories Review | `package.json`, `bun.lock` | `bun audit` identified 4 transitive build/SDK advisories (`@grpc/grpc-js`, `glob`, `minimatch`) confined to dev/tooling and internal Firebase transport; no hardcoded secrets or exposed credentials exist in client code (`Needs Follow-Up`: configure dedicated `SESSION_SECRET` and gateway CSP/HSTS headers in production). |

## PoC Verification

### Unauthenticated Access to Cloud Sync, Credential Management & Admin Payment Endpoints

#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Authentication & Ownership Check |
| Impact | High |
| Affected File | `server.ts:2097-2236`, `server.ts:2576-2750` |
| Test Scenario | `curl -s -o /dev/null -w "%{http_code}" -X POST http://localhost:3000/api/cloud/pull -H "Content-Type: application/json" -d '{"uid":"user-123"}'` |

#### How It Was Fixed
Added `resolveVerifiedRequestIdentity` checks at the entry of every cloud credential, sync, deletion, analytics summary, and admin payment handler inside `withStoreLock`. Requests without a valid `Authorization: Bearer <token>` (signed `tm1.` token or Firebase ID token) are rejected immediately with HTTP `401`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Unauthenticated `POST /api/cloud/pull` arrives without `Authorization` or `x-firebase-token` header | Enters handler at `server.ts:2097` |
| 2 | Calls `resolveVerifiedRequestIdentity` at `server.ts:2100` -> `server/ticketing.ts:1062-1109` returns `null` | No verified identity resolved |
| 3 | Guard at `server.ts:2107-2110` returns `{ unauthorized: true }`, responding with HTTP `401` and `{ error: 'Unauthorized: valid session token required.' }` | **Handled Safely** |

#### Conclusion
**Fix Verified** - Unauthenticated callers can no longer pull or mutate another user's synced records, credentials, or admin merchant settings.

---

### Client-Supplied Price Manipulation & Plan Privilege Escalation

#### Summary
| Field | Value |
|---|---|
| Issue Type | Authorization & Business Logic Bypass |
| Impact | High |
| Affected File | `server.ts:2240-2380`, `server.ts:2791-2874`, `firestore.rules:75-101` |
| Test Scenario | Non-admin user sends `POST /api/payments/verify` with `{"planId":"annual","amount":1,"transactionId":"UTR999888777"}` or pushes `{"users":[{"uid":"<self>","plan":"pro"}]}` to `/api/cloud/push` |

#### How It Was Fixed
`/api/payments/verify` completely ignores client-supplied `amount` and `userId` (unless `actor.isAdmin`), resolves `matchedPlan` strictly from server-side `store.paymentSettings.plans`, records `matchedPlan.amount`, and sets `plan: 'pro'` server-side. Simultaneously, `/api/cloud/push` overrides any incoming non-admin `plan*`, `role`, or `authenticated` payment status with existing store values, and `firestore.rules` blocks direct Firestore client writes that alter `plan`, `planId`, `planTitle`, `planAssignedAt`, or `role`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Authenticated candidate submits manipulated `amount: 1` to `/api/payments/verify` (`server.ts:2766`) or `plan: "pro"` to `/api/cloud/push` (`server.ts:2205`) | Enters server route after token check |
| 2 | `/api/payments/verify` resolves `actor.uid` (`server.ts:2807-2810`), looks up `matchedPlan` in `cfg.plans` (`server.ts:2825-2831`), and writes `amount: matchedPlan.amount` (`server.ts:2850`); `/api/cloud/push` locks `preservedPlan` to `existingByUid` (`server.ts:2259-2279`) | Client-forged amount and plan tier discarded |
| 3 | If attempted directly against Firestore, `firestore.rules:78-100` enforces `!('planId' in incoming())` and unchanged `plan`/`role` for non-admin writes | **Handled Safely** |

#### Conclusion
**Fix Verified** - Neither REST API payloads nor direct Firestore client SDK calls can spoof plan pricing or grant unauthorized `pro` / `admin` privileges.

---

### Analytics Visitor PII Leakage Without Admin Session

#### Summary
| Field | Value |
|---|---|
| Issue Type | Sensitive Data Exposure |
| Impact | Medium |
| Affected File | `server.ts:3560-3596` |
| Test Scenario | `curl -s http://localhost:3000/api/analytics/summary` without admin credentials |

#### How It Was Fixed
Updated both `GET` and `POST /api/analytics/summary` handlers to resolve `actor = await resolveVerifiedRequestIdentity(...)` and pass `Boolean(actor?.isAdmin)` into `buildAnalyticsSummaryFromStore`, withholding `recentVisitors` unless the requester holds a verified admin session.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Anonymous `GET /api/analytics/summary` request arrives at `server.ts:3579` | Enters analytics handler |
| 2 | `resolveVerifiedRequestIdentity` (`server.ts:3582-3588`) returns `null`, so `Boolean(actor?.isAdmin)` evaluates to `false` | Non-admin context flagged |
| 3 | `buildAnalyticsSummaryFromStore(store, false)` omits `recentVisitors` (`[]`) and returns `isAdminView: false` alongside aggregate public counters | **Handled Safely** |

#### Conclusion
**Fix Verified** - Public traffic counters remain functional for the UI while individual visitor details are strictly withheld from non-administrators.
