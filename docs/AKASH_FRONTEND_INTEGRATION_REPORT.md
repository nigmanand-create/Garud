# Akash Frontend Integration Report

**Repository:** `nigmanand-create/Garud`  
**Source branch:** `origin/Akash` (`57f03b2c8980285db951a3d2ef0ffc749844efd0`)  
**Target branch:** `origin/dev` (`5fe4087f8b335a6ca2d0b79bb642475f039d7cb3`)  
**Integration branch:** `integration/akash-frontend`  

---

## 1. Branch & Commit References

- **Base commit (`origin/dev` & initial `origin/integration/akash-frontend`):** `5fe4087f8b335a6ca2d0b79bb642475f039d7cb3`
- **Akash source commit (`origin/Akash`, fast-forward merged):** `57f03b2c8980285db951a3d2ef0ffc749844efd0` (`feat(frontend): update home video hero, marketing header/hero, and order stepper UI`)
- **Backend / Database Schema:** **Unmodified** (`git diff origin/dev -- backend/` is empty).

---

## 2. Files Integrated

### From `origin/Akash` (`57f03b2`)
- `frontend/app/(platform)/page.tsx` — Switches homepage hero from `MarketingLandingHero` to `HomeVideoHero`.
- `frontend/app/styles/home-video-hero.css` — Full-bleed video hero, frosted glass HUD, and responsive layout styles.
- `frontend/app/styles/home.css` — Mobile carousel/snap-scroll rules for `.eco-flow-row` and `.svc-row`.
- `frontend/app/styles/platform.css` — Micro-animation keyframes, `prefers-reduced-motion` reset, and mobile form/action/table responsiveness.
- `frontend/components/marketing/HomeVideoHero.tsx` — Video hero component with `StatStripReveal`.
- `frontend/components/marketing/MarketingHeader.tsx` — Composite React `key`s (`${item.href}-${item.label}`) to eliminate duplicate-key warnings.
- `frontend/components/marketing/MarketingLandingHero.tsx` — Optional `videoSrc` prop with fallback `<img>`.
- `frontend/components/marketing/marketing-site.ts` — Updates partner onboarding link to `/b2b-partners#onboarding`.
- `frontend/components/platform/OrderProgressStepper.tsx` — Wraps stepper graphic in horizontal-scroll `.platform-table-wrap` (`minWidth: 540`) for mobile viewports.
- `frontend/lib/platform/home-content.ts` — Adds `HOME_HERO_VIDEO` constant.

### Changes Made Beyond Akash's Original Commit
1. **CTA & Copy Source-of-Truth Alignment (`home-content.ts`, `page.tsx`):**
   - Moved Akash's hero copy (`videoHeadingLine1`, `videoHeadingLine2`, `videoSub`, `videoTag`) and `enquiryCta` (`/enquiry`, `"Get a Quote"`) into `HOME_CONTENT.hero` in `frontend/lib/platform/home-content.ts`.
   - Bound `HomeVideoHero` in `frontend/app/(platform)/page.tsx` to `HOME_CONTENT.hero`, preserving existing default conversion CTAs (`primaryCta`: `Register as partner` → `/auth/register?type=partner`; `secondaryCta`: `Explore Services` → `/services`).
   - *Note:* Akash's proposed CTA swap (`/services` + `/enquiry`) is preserved in `HOME_CONTENT.hero.enquiryCta` if product approves switching later.
2. **Video Preload & Reduced-Motion Safeguards (`HomeVideoHero.tsx`, `home-video-hero.css`, `MarketingLandingHero.tsx`):**
   - Changed `<video preload="auto">` to `preload="metadata"` in `HomeVideoHero.tsx` and `MarketingLandingHero.tsx` to avoid eager full-MP4 downloads.
   - Added `window.matchMedia('(prefers-reduced-motion: reduce)')` listener in `HomeVideoHero.tsx` (initialized to `false` to prevent SSR hydration mismatch) that pauses `#heroVideo` when reduced motion is active or toggled on, while preserving `muted` and `playsInline` autoplay when permitted.
   - Added `@media (prefers-reduced-motion: reduce)` fallback in `home-video-hero.css` so `.vhero-fade` and `.vhero-heading` render at `opacity: 1` without animation.

---

## 3. CSS Scope & Conflict-Resolution Decisions

- **`home.css`:** Not imported anywhere in `frontend/app/`. Edits in `home.css` have no runtime effect; no global import was added.
- **`home-video-hero.css`:** Imported only by `HomeVideoHero.tsx`. Does not collide with `home.css` at runtime.
- **`platform.css`:** Imported globally for `(platform)` routes via `PlatformLayout`. Additions (animations, `prefers-reduced-motion`, mobile `min-height: 44px` / `font-size: 16px` inputs, `.platform-actions` stacking) are purely visual and preserve all form/auth behavior.
- **`OrderProgressStepper.tsx`:** Shared by `buyer/orders/[id]/page.tsx` and `partner/orders/[id]/page.tsx`. All order status, payment status, and fulfillment calculations remain untouched.

---

## 4. Build, Lint & Test Results

### Frontend (`cd frontend`)
| Command | Result | Details |
|---|---|---|
| `npx tsc --noEmit` | **PASS** | 0 TypeScript errors |
| `npm test` (Vitest) | **PASS** | 14 test files passed, 98/98 tests passed |
| `npm run lint` (`next lint`) | **PASS** | 0 errors (pre-existing `react-hooks/exhaustive-deps` & `@next/next/no-img-element` warnings only) |
| `npm run build` (`next build`) | **PASS** | Production build succeeded across all routes |

### Backend (`cd backend`)
| Command | Result | Details |
|---|---|---|
| `npm run build` (`nest build`) | **PASS** | Compiled cleanly |
| `npm test` (Jest) | **PARTIAL (1 pre-existing failure)** | 32/33 suites passed (272/273 tests). Pre-existing failure: `GovService › keeps admin bid list sealed before closing date` (`src/modules/gov/gov.service.spec.ts` / `gov.service.ts:614`) |
| `npm run test:e2e` | **PASS** | 2/2 suites passed (`app.e2e-spec.ts`, `e2e-workflow.e2e-spec.ts`) |
| `npm run lint` | **FAIL (pre-existing)** | 42 pre-existing ESLint errors; auto-fixed files were reverted via `git checkout -- backend/` so backend remains untouched |

---

## 5. Playwright Validation Results

Tested against `next start --port 3001` (`http://localhost:3001`):
- **Homepage `/` (Desktop `1440×900`):**
  - `hasHorizontalOverflow`: `false` (`scrollWidth: 1440`).
  - `#heroVideo`: `preload="metadata"`, `poster="https://i.ibb.co/tphSghzT/image-3.webp"`, `muted: true`, `paused: false`, `readyState: 4`.
  - CTAs verified: `Register as partner` (`/auth/register?type=partner`) and `Explore Services` (`/services`).
  - Broken images: `0`.
- **Homepage `/` (Mobile `375×812` & `prefers-reduced-motion: reduce`):**
  - `hasHorizontalOverflow`: `false` (`scrollWidth: 375`).
  - Under `prefers-reduced-motion: reduce`: `videoPausedUnderReducedMotion: true`, `.vhero-heading` and `.vhero-fade` opacity `"1"`.
- **Public & Auth Routes:** `/services`, `/enquiry`, `/b2b-partners#onboarding`, `/auth/login`, `/auth/register?type=partner`, and `/marketplace` all resolved and rendered without horizontal overflow or broken images. `/partner` and `/admin` redirected unauthenticated visitors to `/auth/login/*` as expected.
- **Limitation / Environment Note:** Port `3000` was already occupied by an external process (`listen EADDRINUSE :::3000` when starting backend), causing `/platform-api/v1/*` proxy calls (`/auth/me`, `/marketplace/listings`, etc.) and `/favicon.ico` to return HTTP `404`. Live authenticated flows (product detail from API listings, cart/checkout, buyer/partner/admin dashboards, and order detail pages with `OrderProgressStepper`) could not be exercised end-to-end against live backend data in this session.

---

## 6. Outstanding Issues & PR Status

1. **GitHub PR Creation / PR #2 Closure:** Both `github` MCP (`401 Bad credentials`) and `gh` CLI (not logged in) lack GitHub API authentication in this environment. The `integration/akash-frontend` branch is pushed to `origin`, and opening the draft PR (`integration/akash-frontend` → `dev`) and closing obsolete PR #2 (`Akash` → `dev`) must be completed via GitHub UI or authenticated `gh` CLI.
2. **Pre-existing Backend Issues (out of scope):** `gov.service.spec.ts` failure and backend ESLint errors exist on `dev` prior to this integration.
3. **Recommendation:** Open the draft PR from `integration/akash-frontend` into `dev`, close PR #2 referencing the new PR, and run an authenticated browser smoke test on `/buyer/orders/[id]` and `/partner/orders/[id]` once port `3000` is free for the GarudHub backend.
