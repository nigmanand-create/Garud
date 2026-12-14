# Akash Frontend Integration — Phase B Architecture Review

**Reviewed against:** `origin/dev` (`5fe4087f8b335a6ca2d0b79bb642475f039d7cb3`) and `origin/Akash` (`57f03b2c8980285db951a3d2ef0ffc749844efd0`)  
**Local workspace state:** `dev` at `5fe4087f8b335a6ca2d0b79bb642475f039d7cb3` (clean, matches `origin/dev`)  
**Mode:** Read-only architecture review (no implementation changes made)

---

## 1. Component Dependency Map

```text
PlatformLayout (frontend/app/(platform)/layout.tsx)
├── Imports: @/app/styles/platform.css, @/app/styles/blog-legal.css
├── MarketingStyles (frontend/components/marketing/MarketingStyles.tsx)
│   └── Loads /assets/css/marketing-landing-hero.css, bootstrap.min.css, style.css, header-*.css, marketing-footer.css
└── PlatformShell
    └── MarketingShell (frontend/components/marketing/MarketingShell.tsx)
        ├── MarketingHeader (uses HEADER_REGISTER_PARTNER_CTA, headerLoginCtaForPath)
        └── <main>
            ├── HomePage (frontend/app/(platform)/page.tsx)
            │   ├── [dev]   MarketingLandingHero
            │   └── [Akash] HomeVideoHero ──► imports @/app/styles/home-video-hero.css
            │                             └── StatStripReveal
            ├── MarketplaceClient (frontend/app/(platform)/marketplace/MarketplaceClient.tsx)
            │   └── MarketingLandingHero (still used here; optional videoSrc added in Akash)
            ├── BuyerOrderDetailInner (frontend/app/(platform)/buyer/orders/[id]/page.tsx)
            │   └── OrderProgressStepper
            └── PartnerOrderDetailInner (frontend/app/(platform)/partner/orders/[id]/page.tsx)
                └── OrderProgressStepper
```

---

## 2. Actual Consumer / Reference Inventory (Serena)

| Symbol | Defined In | Callers / Consumers |
|---|---|---|
| `HomePage` | `frontend/app/(platform)/page.tsx` | Next.js App Router `/` entry (no internal TS callers) |
| `HomeVideoHero` | `frontend/components/marketing/HomeVideoHero.tsx` *(Akash only)* | `HomePage` (`frontend/app/(platform)/page.tsx`) |
| `MarketingLandingHero` | `frontend/components/marketing/MarketingLandingHero.tsx` | `HomePage` (on `dev`), `MarketplaceClient` (`frontend/app/(platform)/marketplace/MarketplaceClient.tsx`) |
| `StatStripReveal` | `frontend/components/marketing/StatStripReveal.tsx` | `MarketingLandingHero` (on `dev`), `HomeVideoHero` (on `Akash`) |
| `MarketingHeader` | `frontend/components/marketing/MarketingHeader.tsx` | `MarketingShell` (`frontend/components/marketing/MarketingShell.tsx`) |
| `OrderProgressStepper` | `frontend/components/platform/OrderProgressStepper.tsx` | `BuyerOrderDetailInner` (`buyer/orders/[id]/page.tsx`), `PartnerOrderDetailInner` (`partner/orders/[id]/page.tsx`) |
| `HOME_CONTENT` | `frontend/lib/platform/home-content.ts` | `HomePage`, `frontend/lib/__tests__/snapshot-bridge.test.ts` |
| `HEADER_REGISTER_PARTNER_CTA` | `frontend/lib/platform/header-nav.ts` | `MarketingHeader`, `HOME_CONTENT.hero.primaryCta`, `headerAuthCtasHtml` (`snapshot-bridge.ts`), `header-nav.test.ts` |

---

## 3. Homepage CTA & Route Comparison (`dev` vs `Akash`)

| Element | `origin/dev` (`MarketingLandingHero`) | `origin/Akash` (`HomeVideoHero`) |
|---|---|---|
| **Primary CTA** | `HOME_CONTENT.hero.primaryCta` → `Register as partner` (`/auth/register?type=partner`) | Hardcoded `{ href: '/services', label: 'Explore Services' }` |
| **Secondary CTA** | `HOME_CONTENT.hero.secondaryCta` → `Explore Services` (`/services`) | Hardcoded `{ href: '/enquiry', label: 'Get a Quote' }` |
| **Heading / Sub** | `HOME_CONTENT.hero.title` / `lead` | Hardcoded `"Shaping the future"` / `"of drone technology."` / `"We connect buyers, pilots and service providers..."` |
| **Tag** | Not rendered (`trustChips` disabled) | Hardcoded `"Buy · Train · Maintain."` |
| **Stat Strip** | `HOME_CONTENT.hero.statItems` | `HOME_CONTENT.hero.statItems` (preserved) |

**Route Validation:**
- `/services` resolves to `frontend/app/(platform)/services/page.tsx` (`DroneServicesPage`) — valid client page.
- `/enquiry` resolves to `frontend/app/(platform)/enquiry/page.tsx` (`EnquiryPage`) — valid client page wrapped in `<Suspense>`.
- `HOME_CONTENT.hero.primaryCta` and `secondaryCta` are still tested by `frontend/lib/__tests__/snapshot-bridge.test.ts`, so keeping `HOME_CONTENT` intact preserves Vitest tests even if `HomePage` renders `HomeVideoHero` with `/services` and `/enquiry`.
- Partner registration remains accessible in the top header via `HEADER_REGISTER_PARTNER_CTA` in `MarketingHeader`.

---

## 4. CSS Scope & Collision Findings

1. **`home-video-hero.css` (new, imported by `HomeVideoHero.tsx`):**
   - Defines global classes `.hero-sec`, `.hero-raw-video`, `.hero-content`, `.hero-grid`, `.hero-left-block`, `.vhero-heading`, `.vhero-line`, `.vhero-sub`, `.vhero-btn-row`, `.vhero-btn-white`, `.vhero-btn-glass`, `.vhero-tag-wrap`, `.vhero-tag`, `.liquid-glass`.
   - **Collision check:** `frontend/app/styles/home.css` already contains legacy definitions for `.hero-sec`, `.hero-raw-video`, `.hero-content`, `.vhero-*`, and `.liquid-glass`, **but `home.css` is not imported anywhere in `frontend/app/`**. Thus `home-video-hero.css` does not collide with `home.css` at runtime.
   - **Note on `/assets/css/hero-slider.css`:** Only `.hero-content` exists in legacy `public/assets/css/hero-slider.css`, which is not loaded by `MarketingStyles.tsx`.
   - **Important:** `home-video-hero.css` uses `!important` heavily on `.hero-content`, `.hero-left-block`, and `.vhero-tag-wrap`, and uses `width: 100vw; left: 50%; margin-left: -50vw;` on `.hero-sec`. Verify no horizontal overflow occurs on desktop/mobile.

2. **`platform.css` (global across all `(platform)` routes via `PlatformLayout`):**
   - Adds global keyframes (`platformFadeIn`, `platformFadeInUp`, `platformScaleIn`, `platformSpin`, `platformPulseSubtle`) and utility classes.
   - Adds `@media (prefers-reduced-motion: reduce)` with universal `* { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }`.
   - Modifies `.platform-card`, `.platform-btn`, `.platform-form input/select/textarea`, `.platform-table-wrap`, `.platform-subnav`, `.platform-actions`, `.platform-loading::before`, and `.platform-listing-card`.
   - **Platform-wide effect:** On mobile (`<=640px`), `.platform-form input/select/textarea` sets `font-size: 16px; min-height: 44px;` (prevents iOS zoom, good for accessibility), and `.platform-actions` stacks vertically (`<=480px`). `.platform-card` and `.platform-listing-card` gain entrance animations (`platformFadeInUp`). All changes are additive/visual and do not alter form submission or auth logic.

3. **`home.css`:**
   - Adds mobile carousel/snap-scroll rules for `.eco-flow-row` and `.svc-row`. Since `home.css` is not imported in `frontend/app/`, these rules have **no runtime effect** unless `home.css` is imported.

---

## 5. Video Accessibility & Performance Findings

- **`HomeVideoHero.tsx` (`origin/Akash`):**
  - Renders `<video autoPlay muted loop playsInline preload="auto" poster={poster}>` with external MP4 (`HOME_HERO_VIDEO` on `cdn.pixabay.com`) and external poster (`HOME_HERO_IMAGE` on `i.ibb.co`).
  - **Reduced-motion:** `home-video-hero.css` has **no** `@media (prefers-reduced-motion: reduce)` rule for `.vhero-fade` / `.vhero-heading` (though `platform.css`'s global `*` rule shortens CSS animations to `0.01ms`). However, `<video autoPlay>` itself still plays under `prefers-reduced-motion: reduce` unless paused via JS or hidden.
  - **Performance:** `preload="auto"` eagerly downloads the full MP4 on initial landing page load; `preload="metadata"` is lighter if LCP/bandwidth is a concern. Also depends on third-party CDN (`cdn.pixabay.com`), so `poster` fallback is important if blocked or slow.
  - **`MarketingLandingHero.tsx`:** Adds optional `videoSrc?: string` prop (`autoPlay muted loop playsInline preload="auto" poster={imageSrc}` with `<img>` fallback inside `<video>`). Existing callers (`MarketplaceClient`) do not pass `videoSrc`, so they remain unchanged.

---

## 6. Order Stepper Regression Risks

- `OrderProgressStepper` is shared by both **Buyer** (`buyer/orders/[id]/page.tsx`) and **Partner** (`partner/orders/[id]/page.tsx`).
- **Akash change:** Wraps the stepper graphic in `<div className="platform-table-wrap" style={{ position: 'relative', margin: '1rem 0 0.5rem', overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>` with an inner `<div style={{ position: 'relative', minWidth: 540, padding: '0.25rem 0 0.5rem' }}>`.
- **Risk assessment:** **Low.** All step calculation, `order.status` / `order.fulfillmentStatus` / `order.paymentStatus` logic, `progressPercent`, and step badges are untouched. Wrapping in `minWidth: 540` prevents step labels from colliding on narrow mobile screens while preserving desktop layout.

---

## 7. Recommended Minimal Changes for Phase C

1. **Merge/apply `origin/Akash` (`57f03b2`) onto `integration/akash-frontend`** (clean fast-forward from `origin/dev`, zero Git conflicts).
2. **Keep `HOME_CONTENT` intact** in `home-content.ts` so `snapshot-bridge.test.ts` continues to pass.
3. **Optional small hardening (only if desired):**
   - Check `HomeVideoHero` in Playwright for external video/poster load, horizontal overflow (`100vw` on `.hero-sec`), and mobile layout.
   - Verify whether `home.css` was intentionally unimported or if `.eco-flow-row` / `.svc-row` mobile fixes in `home.css` are unneeded dead CSS.

---

## 8. Blockers & Non-Blocking Recommendations

### Blockers
- **None.** Zero Git merge conflicts, zero backend/API/auth/dependency changes, and both `/services` and `/enquiry` routes exist and resolve cleanly.

### Non-Blocking Recommendations
1. Consider `preload="metadata"` (instead of `preload="auto"`) on `HomeVideoHero` `<video>` if Lighthouse/LCP bandwidth is impacted by the external Pixabay MP4.
2. Consider pausing or respecting `prefers-reduced-motion: reduce` for `<video autoPlay>` in `HomeVideoHero`.
3. Verify in Playwright during Phase E that `.hero-sec` (`width: 100vw; left: 50%; margin-left: -50vw`) does not cause horizontal scrollbar overflow on desktop or mobile.
4. Note that `frontend/app/styles/home.css` is not imported anywhere in `frontend/app/`, so Akash's edits to `home.css` have no runtime effect unless imported.
