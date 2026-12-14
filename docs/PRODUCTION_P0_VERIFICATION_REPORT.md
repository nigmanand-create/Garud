# GarudHub — Independent P0 Remediation Verification Report

**Reviewer Role:** Independent Principal Security Engineer & Production Readiness Reviewer  
**Date:** 2026-12-15  
**Worktree:** `../garud-p0-remediation`  
**Branch:** `fix/production-p0-remediation` (from `5e747d0`)

---

## 1. Workstream Verification Matrix

### P0-1: Upload Storage (`SEC-CRIT-01`)
- **Final Status:** **VERIFIED WITH CONDITIONS**
- **Implementation verified:** YES
- **Regression test verified:** YES (`upload-storage.spec.ts` — 17/17 passed)
- **Runtime behavior verified:** PARTIAL (local storage, symlink/path traversal rejection, and production startup validation verified; live S3/R2 bucket upload/download **not executed** because S3/R2 test credentials are unavailable)
- **External readiness check:** `backend/.env` has `UPLOAD_STORAGE`, `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_USE_IAM_ROLE` all unset/empty.
- **Files:**
  - `backend/src/config/env.validation.ts` (`assertProductionSecrets`)
  - `backend/src/shared/storage/upload-storage.ts` (`LocalUploadStorage`, `S3UploadStorage`, `uploadStorageFactory`)
  - `backend/src/shared/storage/upload-storage.spec.ts`
- **Manual verification steps once provisioned:**
  1. Provision a private S3 or Cloudflare R2 bucket with public access blocked.
  2. Set `UPLOAD_STORAGE=s3` (or `r2`), `S3_BUCKET`, `S3_REGION`, and `S3_ACCESS_KEY_ID`/`S3_SECRET_ACCESS_KEY` (or `S3_USE_IAM_ROLE=true`), plus `S3_ENDPOINT` for R2.
  3. Upload a partner KYC PDF and download it back via the authenticated document endpoint, confirming the object exists in the bucket and is inaccessible without signed/authenticated access.

---

### P0-2: Refresh-Token Rotation & Reuse Detection (`AUTH-HIGH-01`)
- **Final Status:** **VERIFIED**
- **Implementation verified:** YES
- **Regression test verified:** YES (`auth-session-p0.spec.ts` — 6/6 passed; `auth.service.spec.ts` passed; `refresh-concurrency.test.ts` — 2/2 passed)
- **Runtime behavior verified:** YES (verified against PostgreSQL 16 and live Playwright on port `3003`)
- **Concurrency & Replay Analysis:**
  - **Simultaneous requests with same token:** `AuthService.refresh()` atomically consumes the token via `updateMany({ where: { id, userId, tokenHash, revokedAt: null, expiresAt: { gt: now } } })` (`count === 1`). Exactly one request wins and rotates; the losing request detects `revokedAt !== null` (`isReuse = true`) and revokes the entire `familyId` (including the winning successor) while keeping independent device families active.
  - **Legitimate sequential retry & replay:** Sequential refresh with the rotated successor succeeds and preserves `familyId`; replaying an already-used token revokes the family.
  - **Cross-tab mitigation:** Because strict server-side reuse detection revokes the family on concurrent cross-tab `401` refreshes, `frontend/lib/api/client.ts` (`ensureRefreshed`) now coordinates refreshes across browser tabs using `navigator.locks.request('garud_auth_refresh', ...)` and a short-lived `localStorage` timestamp (`garud_auth_refreshed_at`, 5s window) so a second tab skips duplicate `/auth/refresh` calls and retries with the freshly rotated cookie — preserving strict backend replay detection without weakening it.
- **Files:**
  - `backend/prisma/schema.prisma`, `backend/prisma/migrations/20261215033000_add_refresh_token_family/migration.sql`
  - `backend/src/modules/identity/auth.service.ts`
  - `backend/src/modules/identity/auth-session-p0.spec.ts`
  - `frontend/lib/api/client.ts`, `frontend/lib/__tests__/refresh-concurrency.test.ts`

---

### P0-3: Logout with Expired Access Token (`AUTH-HIGH-02`)
- **Final Status:** **VERIFIED**
- **Implementation verified:** YES
- **Regression test verified:** YES (`auth-session-p0.spec.ts` — HTTP `204` with expired access JWT)
- **Runtime behavior verified:** YES (Playwright live flow: `POST /platform-api/v1/auth/logout` returned `204`, subsequent `GET /platform-api/v1/auth/me` returned `401`)
- **Files:**
  - `backend/src/modules/identity/auth.controller.ts`
  - `backend/src/modules/identity/auth.service.ts`

---

### P0-4: CSRF Protection & Content Security Policy (`SEC-HIGH-03`)
- **Final Status:** **VERIFIED**
- **Implementation verified:** YES
- **Regression test verified:** YES (`env.validation.spec.ts` + `csrf-origin.spec.ts` — 24/24 passed; `csrf.test.ts` + `proxy-route.test.ts` — 7/7 passed)
- **Runtime behavior verified:** YES (isolated backend on port `3002` + Next.js production server on port `3003`)
- **Resolved Gaps:**
  1. `backend/src/config/env.validation.ts` (`assertOriginConfig`) now requires `PUBLIC_APP_URL` in `NODE_ENV=production` and validates both `PUBLIC_APP_URL` and `ALLOWED_ORIGINS` as exact `http(s)` URL origins (rejecting wildcards `*`, malformed URLs, credentials, paths, query strings, and fragments).
  2. `backend/src/shared/guards/csrf-origin.ts` and `frontend/lib/security/csrf.ts` now share identical exact-origin parsing (`parseExactOrigin`), never auto-trust `localhost` or arbitrary `requestOrigin` in production, and allow configurable local origins including port `3003` in non-production.
  3. Fixed a regex bug in `frontend/app/platform-api/v1/[...path]/route.ts` where `/\x08garud_(access|refresh)=/` failed to detect auth cookies; replaced with `/(?:^|;\s*)garud_(?:access|refresh)=/` while continuing to forward `Origin`/`Referer` to NestJS so proxy requests never bypass backend CSRF validation.
- **Live Evidence (port `3003`):**
  - Playwright login (`buyer@garudhub.local`) -> `/buyer/rfqs` (`GET /auth/me` `200`) -> `POST /platform-api/v1/auth/refresh` (`200`, previously `403`) -> `GET /auth/me` (`200`) -> `POST /platform-api/v1/auth/logout` (`204`) -> `GET /auth/me` (`401`).
  - `curl -X POST http://localhost:3003/platform-api/v1/auth/logout -H "Origin: https://evil.com" -H "Cookie: garud_refresh=dummy"` -> `403`.
  - `curl -X POST http://localhost:3003/platform-api/v1/auth/logout -H "Cookie: garud_access=dummy"` -> `403`.

---

### P0-5: Global UTR Uniqueness at Database Level (`DATA-HIGH-04`)
- **Final Status:** **VERIFIED**
- **Implementation verified:** YES
- **Regression test verified:** YES (`payments-utr-db.spec.ts` + `payments.service.spec.ts` passed)
- **Runtime behavior verified:** YES (PostgreSQL 16 partial unique index `payment_transactions_active_utr_uidx`)

---

### P0-6: Database Readiness & Sentry Error Monitoring (`OPS-HIGH-06`)
- **Final Status:** **VERIFIED WITH CONDITIONS**
- **Implementation verified:** YES
- **Regression test verified:** YES (`health-sentry-p0.spec.ts` — 5/5 passed)
- **Runtime behavior verified:** PARTIAL (`/health` and `/health/ready` verified; live Sentry event delivery **not executed**)
- **External readiness check:** `SENTRY_DSN` is unset/empty in `backend/.env`, and Sentry MCP (`find_projects` in org `fixmyplatform`) returned `[]` (0 projects).
- **Manual verification steps once provisioned:**
  1. Create a NestJS/Node project in Sentry org `fixmyplatform`.
  2. Set `SENTRY_DSN` in production environment variables.
  3. Trigger a controlled 500 error in staging and confirm the event arrives in Sentry with `authorization`, `cookie`, and secret fields redacted.

---

## 2. Independent Investigation of `gov.service.spec.ts`

- **Result:** **Pre-existing failure unrelated to `fix/production-p0-remediation`.**
- **Evidence:** `git diff 5e747d0 -- backend/src/modules/gov/` is `0` lines.
- **Root Cause:** `backend/src/modules/gov/gov.service.spec.ts:182` hardcodes `const closing = new Date('2026-12-01T00:00:00Z');`. On `2026-12-15`, `areTenderBidsUnsealed(closing)` evaluates to `true`, so `GovService.listBidsForAdmin` calls `this.prisma.govOpportunityBid.findMany(...)`, which is unmocked in that test case and returns `undefined`, throwing `TypeError: Cannot read properties of undefined (reading 'map')` at `gov.service.ts:614`. Left untouched per scope rules.

---

## 3. Full Verification Suite Summary

| Suite / Check | Result | Notes |
|---|---|---|
| Backend `npm run build` | **PASS** | 0 TypeScript errors |
| Backend `npm test` (full Jest) | **38/39 suites, 326/327 tests PASS** | Only failure: pre-existing `gov.service.spec.ts:183` |
| Backend `npm run test:e2e` | **2/2 suites PASS** | `app.e2e-spec.ts`, `e2e-workflow.e2e-spec.ts` |
| Backend ESLint (modified files) | **PASS** | `csrf-origin.ts`, `env.validation.ts` 0 errors (full-repo `eslint` has pre-existing errors noted in audit) |
| Frontend `npx tsc --noEmit` | **PASS** | 0 errors |
| Frontend `npm test` (Vitest) | **17/17 files, 107/107 tests PASS** | Includes `csrf.test.ts`, `proxy-route.test.ts`, `refresh-concurrency.test.ts` |
| Frontend `npm run lint` | **PASS** | 0 errors (pre-existing warnings only) |
| Frontend `npm run build` | **PASS** | Built cleanly against isolated `.next` |
| Live Playwright + CSRF (`:3003` -> `:3002`) | **PASS** | Login `200`, Refresh `200`, Logout `204`, Post-logout `/auth/me` `401`, Evil/missing Origin `403` |

---

## 4. Final Verdict

**P0 VERIFICATION INCOMPLETE** — All application code, CSRF/origin validation, cross-tab refresh coordination, database constraints, and local runtime/Playwright checks are verified and passing; only external S3/R2 bucket and Sentry DSN provisioning remain unverified in a live external environment.
