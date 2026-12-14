# GarudHub — P0 Production Blocker Remediation Report

**Date:** 2026-12-15  
**Worktree:** `../garud-p0-remediation`  
**Branch:** `fix/production-p0-remediation` (branched from `5e747d0`)  
**Scope:** All six P0 blockers from `docs/PRODUCTION_READINESS_AUDIT.md`

---

## Summary of Implemented Fixes

### P0-1: Production-Safe File Storage (`SEC-CRIT-01`)
- **`backend/src/config/env.validation.ts`:** Enforced `UPLOAD_STORAGE=s3` or `r2` when `NODE_ENV=production`, requiring `S3_BUCKET`, `S3_REGION`, and valid S3 credentials (or `S3_USE_IAM_ROLE=true`).
- **`backend/src/shared/storage/upload-storage.ts`:**
  - `uploadStorageFactory` refuses local storage fallback in `NODE_ENV=production`.
  - `S3UploadStorage` uses explicit credentials only when both key/secret are provided (supporting IAM role fallback).
  - `LocalUploadStorage.absolutePathForKey` & `assertNoSymlinkEscape` reject empty/whitespace keys, null bytes, absolute paths, `..` traversal, and symlink escapes outside `UPLOAD_DIR`.
- **Tests:** `backend/src/shared/storage/upload-storage.spec.ts` — **17/17 passed**.
- **Future note:** Malware scanning (ClamAV/S3 object scan) remains a P3 enhancement.

### P0-2: Atomic Refresh Token Rotation & Reuse Detection (`AUTH-HIGH-01`)
- **`backend/prisma/schema.prisma` & `backend/prisma/migrations/20261215033000_add_refresh_token_family/migration.sql`:** Added nullable `familyId` (`family_id`) column and index on `refresh_tokens`.
- **`backend/src/modules/identity/auth.service.ts`:**
  - `issueTokens` assigns a per-login `familyId` and preserves it across rotations inside the same transaction.
  - `refresh()` atomically consumes the token via `tx.refreshToken.updateMany({ where: { id, userId, tokenHash, revokedAt: null, expiresAt: { gt: now } }, data: { revokedAt: now } })` (`count === 1`).
  - Replaying a previously revoked, cryptographically valid token triggers family-wide revocation outside the rolled-back transaction while leaving other device sessions unaffected.
- **Tests:** `backend/src/modules/identity/auth-session-p0.spec.ts` (real PostgreSQL concurrency & replay suite) + `auth.service.spec.ts` — **10/10 passed**.

### P0-3: Fix Logout with Expired Access Token (`AUTH-HIGH-02`)
- **`backend/src/modules/identity/auth.controller.ts` & `auth.service.ts`:**
  - Removed `JwtAuthGuard` from `POST /api/v1/auth/logout` so expired access tokens do not block cookie clearing or session revocation.
  - `AuthService.logout` safely verifies the `garud_refresh` cookie (`ignoreExpiration: true`) without leaking existence and revokes only that session's `RefreshToken` row, while `clearAuthSession` clears `garud_access` and `garud_refresh` with matching `path`/`sameSite`/`httpOnly`/`secure` attributes.
- **Tests:** Verified in `auth-session-p0.spec.ts` (expired access JWT, missing/invalid/already-revoked cookies).

### P0-4: CSRF Protection & Content Security Policy (`SEC-HIGH-03`)
- **`backend/src/shared/guards/csrf-origin.ts` & `backend/src/app.module.ts`:** Added `CsrfOriginMiddleware` enforcing exact `Origin`/`Referer` origin matching (scheme + host + port) on cookie-authenticated mutations (`POST`/`PUT`/`PATCH`/`DELETE`), failing closed when both headers are missing while exempting Razorpay webhook and Bearer-only machine requests.
- **`frontend/lib/security/csrf.ts` & `frontend/app/platform-api/v1/[...path]/route.ts`:** Enforced identical origin validation at the Next.js proxy boundary and forwarded `Origin`/`Referer` headers upstream.
- **`backend/src/main.ts` & `frontend/next.config.ts`:** Enabled Helmet CSP on backend API responses and restrictive CSP + `X-Content-Type-Options`, `Referrer-Policy`, and `X-Frame-Options` headers on frontend routes (no `*` sources, no `unsafe-eval` in production).
- **Tests:** `backend/src/shared/guards/csrf-origin.spec.ts` (**9/9 passed**) and `frontend/lib/__tests__/csrf.test.ts` (**3/3 passed**).

### P0-5: Global UTR Uniqueness at Database Level (`DATA-HIGH-04`)
- **Preflight:** Verified `0` duplicate active UTR rows in local PostgreSQL (`garudhub`).
- **`backend/prisma/seed.ts`:** Replaced hardcoded `HDFC261012984102` with `SEED-CONFIRMED-PO-2026-001`.
- **`backend/prisma/migrations/20261215034500_utr_partial_unique_index/migration.sql`:** Created PostgreSQL partial unique index `payment_transactions_active_utr_uidx` on `utr_number` `WHERE utr_number IS NOT NULL AND status IN ('PROCESSING', 'SUCCESS', 'REFUNDED')`.
- **`backend/src/modules/payments/payments.service.ts`:** Handled Prisma `P2002` unique constraint errors cleanly with `ConflictException` (409).
- **Tests:** `backend/src/modules/payments/payments-utr-db.spec.ts` + `payments.service.spec.ts` — **9/9 passed** (including raw SQL duplicate insert rejection).

### P0-6: Database Readiness Probe & Sentry Monitoring (`OPS-HIGH-06`)
- **`backend/src/app.controller.ts`:** Kept `GET /api/v1/health` as a DB-independent liveness probe (`200`), and added `GET /api/v1/health/ready` executing `SELECT 1` with a 2s timeout (`200` when ready, `503` without internal error details when DB is down).
- **`deploy/scripts/post-deploy-health-check.sh`:** Updated post-deploy probe to `/platform-api/v1/health/ready`.
- **`backend/src/shared/sentry/sentry.init.ts`, `sentry-exception.filter.ts`, `main.ts`:** Added `redactSentryEvent` `beforeSend` scrubber (strips `authorization`, `cookie`, `set-cookie`, `x-razorpay-signature`, and password/token/secret fields) and registered `SentryGlobalFilter` capturing `>= 500` server errors when Sentry is initialized while passing `4xx` responses through unchanged.
- **External Sentry Config Note:** Sentry MCP (`fixmyplatform`) currently has `0` projects configured; create a Sentry project and set `SENTRY_DSN` in production environment variables before launch.
- **Tests:** `backend/src/shared/sentry/health-sentry-p0.spec.ts` — **5/5 passed**.

---

## Verification Results

- **Backend P0 Suites:** **7/7 suites, 50/50 tests passed** (`upload-storage.spec.ts`, `auth.service.spec.ts`, `auth-session-p0.spec.ts`, `csrf-origin.spec.ts`, `payments.service.spec.ts`, `payments-utr-db.spec.ts`, `health-sentry-p0.spec.ts`).
- **Backend Build:** `nest build` — **PASS**.
- **Frontend Verification:** `npx tsc --noEmit` (**PASS**), `vitest` (**15/15 files, 101/101 tests PASS**), `next lint` (**0 errors**), `next build` (**PASS**).
