# GarudHub — Complete Dashboard UI/UX Audit

**Audit Date:** 2026-12-15  
**Audited Worktree & Branch:** `../garud-p0-remediation` (`fix/production-p0-remediation`, base `5e747d0`)  
**Mode:** Strictly Read-Only Audit (zero application source, CSS, markup, or dependency changes)  
**Visual Evidence:** `docs/dashboard-ux-evidence/` (24 screenshots across Buyer, Partner, Admin, and Government dashboards)

---

## A. Executive Summary

### Overall Dashboard UX Assessment
GarudHub is a functional, data-connected B2B drone commerce and operations platform built on **Next.js 15.5.4 (App Router)**, **React 19.1.0**, and a **custom CSS design system** (`frontend/app/styles/platform.css`, 9,608 lines; zero shadcn/ui, Radix, Tailwind, or chart-library dependencies). All four roles (**Buyer**, **Partner**, **Admin**, **Government**) are backed by live NestJS `/api/v1` endpoints via `/platform-api/v1/*` rather than mock data. However, the product currently feels like **two different applications stitched together**: Partner Hub and Admin Operations Console share a cohesive dedicated app shell, whereas Buyer routes render inside the marketing site chrome with no dedicated dashboard overview or sidebar, and mobile/tablet responsiveness has several material usability defects.

- **Visual Quality:** Desktop Partner Hub and Admin Console are clean, legible, and well-structured (`--platform-accent: #1e3a29`, `--platform-cta: #e06d00`, `--platform-bg: #f8fafc`). Inconsistencies appear in mixed icon systems (Bootstrap Icons `bi-*` vs raw emojis `📦`, `⏳`, `💳` in `admin/orders/page.tsx`), plain bullet lists instead of visual charts/cards on analytics and Government home, and unstyled orphan KPI tiles.
- **Functional UX:** Core CRUD, RFQ, order, KYC, and audit-log workflows work end-to-end against PostgreSQL. However, `PartnerAppShell` lacks a shell-level `<RequireAuth>` wrapper (unlike `AdminAppShell`), `PartnerSidebarNav` omits `/partner/activity`, `GovernmentSidebarNav` highlights two nav items simultaneously on `/government/dashboard` and drops the shell when navigating to `/buyer/*`, and `NotificationBell` lacks Escape-key dismissal.
- **Responsive Assessment:** Partner and Admin routes report `0` horizontal page overflow across all 6 viewports (`1440×900` down to `375×812`), **but** mobile navigation collapses 13–15 sidebar links into a blind horizontally-scrollable pill strip with no drawer, `admin/orders` header title squeezes to 3 lines beside its CTA on `390px`, `buyer/orders` renders a clipped horizontal table on mobile instead of stacked cards (unlike `partner/orders`), and **all Buyer routes overflow horizontally (`+37px` to `+39px`) at `1024×768` and `1280×800`** due to `MarketingHeader`.
- **Accessibility:** `ConfirmDialog` implements proper focus trapping, Escape handling, and scroll locking; `DataTable` and `PlatformPageHeader` maintain clean `<h1>` hierarchy (`1` per page) and `0` unlabeled buttons across tested routes. Gaps remain in `NotificationBell` keyboard dismissal, missing chart text/table alternatives on `partner/analytics`, and the mobile `Ask Garud` floating launcher rendering without visible label/icon on Partner mobile (`390×844`).
- **Performance Observations:** All dashboard pages are `'use client'` shells fetching via `apiRequest` + `useEffect`, causing full-page loading states on route transitions rather than Next.js Server Component streaming, and `platform.css` is a single 9,608-line stylesheet loaded globally. Zero hydration warnings or console 5xx errors occurred during Playwright navigation.

### Top Five UX Problems
1. **No Dedicated Buyer App Shell or Overview (`/buyer`):** Buyer routes fall back to `MarketingShell` (`PlatformShell.tsx:31`), exposing the marketing header/footer, lacking a sidebar/overview, and causing **horizontal overflow (`+37px`–`+39px`) at `1024×768` and `1280×800`** across all 6 tested Buyer pages.
2. **Mobile Sidebar Collapses Into an Unusable 13–15 Item Horizontal Scroll Strip:** `PartnerAppShell` and `AdminAppShell` have no mobile drawer/menu toggle; users on `390×844` must blindly swipe a single-row strip (`partner-overview-mobile.png`, `admin-verification-mobile.png`).
3. **Buyer Orders Table Clips on Mobile (`buyer-orders-mobile.png`):** Unlike `partner/orders` (which renders stacked mobile cards in `partner-orders-mobile.png`), `buyer/orders` renders a wide horizontal table that clips columns on `390×844`.
4. **Floating `Ask Garud` Widget Overlaps Controls & Loses Visible Label/Icon on Partner Mobile:** On `390×844`, the bottom-right dark-green pill overlaps the `View` button on `partner-orders-mobile.png` and KPI cards on `partner-overview-mobile.png` while rendering as an empty oval.
5. **Admin Order Oversight Mobile Header Squeeze & Empty-Table Header Clipping:** On `admin-orders-mobile.png`, `Platform Order Oversight` wraps into 3 narrow lines beside `GMV & RFQ analytics →`; on `admin-verification-mobile.png`, empty filter results still render clipped `<thead>` columns instead of `EmptyState`.

---

## B. Route Inventory

All routes discovered in `frontend/app/(platform)/` via Serena (`s.fs.find_file("page.tsx", "frontend/app")`). All dashboard routes fetch live backend APIs under `/platform-api/v1/*`.

| Role | Route | Page purpose | Layout / Shell | Data source |
|---|---|---|---|---|
| **Buyer** | `/buyer/rfqs` | Buyer RFQ list | `MarketingShell` | `GET /buyer/rfqs` |
| **Buyer** | `/buyer/rfqs/new` | Create new RFQ | `MarketingShell` | `POST /buyer/rfqs` |
| **Buyer** | `/buyer/rfqs/[id]` | RFQ detail & compare quotes | `MarketingShell` | `GET /buyer/rfqs/:id` |
| **Buyer** | `/buyer/orders` | Buyer order list | `MarketingShell` | `GET /buyer/orders` |
| **Buyer** | `/buyer/orders/[id]` | Order detail, payment & tracking | `MarketingShell` | `GET /buyer/orders/:id` |
| **Buyer** | `/buyer/cart` | Shopping cart | `MarketingShell` | `GET /buyer/cart` |
| **Buyer** | `/buyer/checkout` | Checkout & address selection | `MarketingShell` | `GET/POST /buyer/checkout` |
| **Buyer** | `/buyer/addresses` | Saved delivery addresses | `MarketingShell` | `GET/POST /buyer/addresses` |
| **Buyer** | `/buyer/messages` | Buyer–partner message threads | `MarketingShell` | `GET /messages/threads` |
| **Partner** | `/partner` | Partner overview & attention KPIs | `PartnerAppShell` | `GET /partner/operational-summary` |
| **Partner** | `/partner/application` | Onboarding & company profile | `PartnerAppShell` | `GET/PATCH /partner/application` |
| **Partner** | `/partner/documents` | KYC & compliance document uploads | `PartnerAppShell` | `GET/POST /partner/documents` |
| **Partner** | `/partner/catalog` | Product & service listings | `PartnerAppShell` | `GET /partner/listings` |
| **Partner** | `/partner/catalog/new` | Create listing | `PartnerAppShell` | `POST /partner/listings` |
| **Partner** | `/partner/catalog/[id]` | Edit listing | `PartnerAppShell` | `GET/PATCH /partner/listings/:id` |
| **Partner** | `/partner/orders` | Incoming partner orders | `PartnerAppShell` | `GET /partner/orders` |
| **Partner** | `/partner/orders/[id]` | Order fulfillment & shipping | `PartnerAppShell` | `GET/PATCH /partner/orders/:id` |
| **Partner** | `/partner/rfqs` | Invited RFQ inbox | `PartnerAppShell` | `GET /partner/rfqs` |
| **Partner** | `/partner/rfqs/[id]` | Submit/revise quotation | `PartnerAppShell` | `GET/POST /partner/rfqs/:id` |
| **Partner** | `/partner/enquiries` | Buyer enquiries | `PartnerAppShell` | `GET /partner/enquiries` |
| **Partner** | `/partner/leads` | CRM lead pipeline | `PartnerAppShell` | `GET /partner/leads` |
| **Partner** | `/partner/messages` | Partner messaging inbox | `PartnerAppShell` | `GET /messages/threads` |
| **Partner** | `/partner/services` | Service capabilities | `PartnerAppShell` | `GET/PATCH /partner/services` |
| **Partner** | `/partner/service-requests` | Assigned service jobs | `PartnerAppShell` | `GET /partner/service-requests` |
| **Partner** | `/partner/training` | Training programs | `PartnerAppShell` | `GET /partner/training` |
| **Partner** | `/partner/partnerships` | Distributor/OEM partnerships | `PartnerAppShell` | `GET /partner/partnerships` |
| **Partner** | `/partner/analytics` | Views, lead funnel & RFQ stats | `PartnerAppShell` | `GET /partner/analytics` |
| **Partner** | `/partner/subscription` | Plan & GST billing | `PartnerAppShell` | `GET /partner/subscription` |
| **Partner** | `/partner/activity` | Partner activity log *(omitted from sidebar)* | `PartnerAppShell` | `GET /partner/activity` |
| **Admin** | `/admin` | Operations queue triage & audit | `AdminAppShell` | `GET /admin/overview` |
| **Admin** | `/admin/applications` | Partner KYC queue | `AdminAppShell` | `GET /admin/applications` |
| **Admin** | `/admin/applications/[id]` | KYC review & approve/reject | `AdminAppShell` | `GET/POST /admin/applications/:id` |
| **Admin** | `/admin/enquiries` | Enquiry triage & routing | `AdminAppShell` | `GET /admin/enquiries` |
| **Admin** | `/admin/leads` | Platform lead oversight | `AdminAppShell` | `GET /admin/leads` |
| **Admin** | `/admin/service-requests` | Service request dispatch | `AdminAppShell` | `GET /admin/service-requests` |
| **Admin** | `/admin/gov-opportunities` | Gov & tender management | `AdminAppShell` | `GET /admin/gov-opportunities` |
| **Admin** | `/admin/gov-opportunities/[id]` | Tender detail & sealed bids | `AdminAppShell` | `GET /admin/gov-opportunities/:id` |
| **Admin** | `/admin/partnerships` | Partnership approvals | `AdminAppShell` | `GET /admin/partnerships` |
| **Admin** | `/admin/listings` | Listing moderation queue | `AdminAppShell` | `GET /admin/listings` |
| **Admin** | `/admin/listings/[id]` | Listing moderation detail | `AdminAppShell` | `GET/PATCH /admin/listings/:id` |
| **Admin** | `/admin/orders` | Order & GMV oversight | `AdminAppShell` | `GET /admin/orders` |
| **Admin** | `/admin/orders/[id]` | Order detail | `AdminAppShell` | `GET /admin/orders/:id` |
| **Admin** | `/admin/orders/[id]/cancel` | Order cancellation | `AdminAppShell` | `POST /admin/orders/:id/cancel` |
| **Admin** | `/admin/orders/[id]/payment` | Offline UTR payment verification | `AdminAppShell` | `POST /admin/orders/:id/payment` |
| **Admin** | `/admin/analytics` | GMV & RFQ analytics | `AdminAppShell` | `GET /admin/analytics` |
| **Admin** | `/admin/billing` | Partner plans & billing | `AdminAppShell` | `GET /admin/billing` |
| **Admin** | `/admin/users` | User & role management | `AdminAppShell` | `GET/PATCH /admin/users` |
| **Admin** | `/admin/audit-log` | Platform audit log | `AdminAppShell` | `GET /admin/audit-log` |
| **Government** | `/government/dashboard` | Sealed tender bids & quick links | `GovernmentAppShell` | `GET /buyer/gov-opportunities/bids/mine` |
| **Government** | `/government` | Browse gov opportunities *(dual shell)* | `GovernmentAppShell` (if `GOVERNMENT`) / `MarketingShell` | `GET /gov-opportunities` |
| **Government** | `/government/[id]` | Tender detail & bid submission | `GovernmentAppShell` (if `GOVERNMENT`) / `MarketingShell` | `GET /gov-opportunities/:id` |

### Navigation & Route Anomalies
- **Missing Overview Route:** `/buyer` does not exist; buyers have no unified home dashboard.
- **Missing Sidebar Link:** `/partner/activity` exists as a page and is linked from `/partner` (`Activity log · Analytics`), but is missing from `PartnerSidebarNav`.
- **Shell Context Loss:** Clicking `My RFQs`, `My orders`, or `Cart` in `GovernmentSidebarNav` navigates to `/buyer/*`, where `PlatformShell` drops `GovernmentAppShell` and renders `MarketingShell`.
- **Dual Active Link:** In `GovernmentSidebarNav`, `/government/dashboard` activates **both** `My work` and `Browse opportunities` (`/government`) because `isActive` matches `pathname.startsWith('/government/')`.

---

## C. Dashboard-by-Dashboard Review

### 1. Buyer Dashboard (`/buyer/*`)
- **Overview & Navigation:** No `/buyer` overview exists; navigation relies on the marketing topbar `Account` dropdown, breaking task continuity.
- **Main Pages, Tables & Forms:** `buyer/rfqs` and `buyer/orders` render clean desktop tables (`buyer-rfqs-desktop.png`, `buyer-orders-desktop.png`), and `buyer/rfqs/new` provides a structured RFQ creation form. On mobile (`390×844`), `buyer/orders` clips columns horizontally (`buyer-orders-mobile.png`) instead of stacking cards.
- **Responsive & States:** All 6 tested Buyer routes overflow horizontally (`scrollW: 1319` at `1280×800`; `scrollW: 1061` at `1024×768`).

### 2. Partner Dashboard (`/partner/*`)
- **Overview & Navigation:** `PartnerAppShell` provides a clear left sidebar grouped into Home, Onboarding, Commerce, Inbox, and Growth (`partner-overview-desktop.png`). `Operations at a glance` highlights actionable tiles (`Orders to fulfill`, `New leads`) with amber borders, though the 5-column grid leaves an orphan 6th card on row 2. `PartnerAppShell` does not wrap children in `<RequireAuth>`.
- **Main Pages, Tables & Forms:** `partner/orders` uses stacked cards on mobile (`partner-orders-mobile.png`) — a strong pattern that should be standardized across Buyer and Admin tables. `partner/application` and `partner/documents` handle onboarding and KYC uploads cleanly.
- **Charts (`partner/analytics`):** `partner-analytics-desktop.png` displays real backend data (views, orders, GMV `₹15,70,000`), but the "Listing views (last 30 days)" bar chart lacks Y-axis values, X-axis dates, and hover tooltips, while Lead Funnel and RFQ Performance are plain `<ul>` bullet lists.
- **Mobile:** Zero horizontal page overflow (`390×844`, `375×812`), but the 15-item horizontal pill strip is hard to navigate and the `Ask Garud` button overlaps the 3rd order card's `View` CTA.

### 3. Admin Dashboard (`/admin/*`)
- **Overview & Navigation:** `AdminAppShell` properly enforces `<RequireAuth roles={['PLATFORM_ADMIN']} loginIntent="admin">`. `admin-overview-desktop.png` presents clear queue triage tiles (`1 Stale partner leads`, `14 Orders with payment pending`), quick links, and a `Recent activity` audit table.
- **Tables & Modals:** `admin/applications` renders clipped `<thead>` headers even when empty (`admin-verification-mobile.png`). `admin/orders` mixes emoji icons (`📦`, `⏳`, `💳`) with Bootstrap Icons and squeezes the mobile header title (`admin-orders-mobile.png`).

### 4. Government Dashboard (`/government/dashboard`, `/government`)
- **Overview & Navigation:** `GovernmentAppShell` gives `GOVERNMENT` users a focused workspace (`government-dashboard-desktop.png`), with a clean `No sealed bids yet` empty state. However, `Quick links` renders as an unstyled bulleted list, `Browse opportunities` stays highlighted alongside `My work`, and clicking `My RFQs` exits `GovernmentAppShell`.

---

## D. UX Scorecard

| Area | Buyer | Partner | Admin | Government | Basis |
|---|---:|---:|---:|---:|---|
| **Visual quality** | 6 | 8 | 8 | 7 | Partner/Admin desktop shells are clean; Buyer uses marketing chrome; Admin orders uses raw emojis. |
| **Navigation** | 4 | 7 | 7 | 5 | Buyer lacks sidebar/overview; Partner/Admin mobile uses 15-item scroll strip; Gov double-highlights & drops shell on `/buyer/*`. |
| **Information hierarchy** | 6 | 8 | 8 | 7 | Clear `h1` + subtitle + KPI triage on Partner/Admin; orphan 6th KPI tile and plain bullet lists on analytics/Gov. |
| **Task completion** | 7 | 8 | 8 | 7 | End-to-end RFQ, order, KYC, and audit flows work with live APIs; mobile nav friction slows multi-section tasks. |
| **Forms** | 7 | 8 | 7 | 7 | Clear labels and validation; no unsaved-changes guard on long multi-field forms. |
| **Tables** | 5 | 8 | 6 | 7 | `partner/orders` stacks cards on mobile; `buyer/orders` clips horizontally; `admin/applications` clips empty `<thead>`. |
| **Responsive design** | 4 | 6 | 6 | 6 | Buyer overflows at `1024px`/`1280px`; `admin/orders` squeezes mobile header; `Ask Garud` overlaps mobile CTAs. |
| **Accessibility** | 7 | 7 | 7 | 7 | `ConfirmDialog` traps focus & handles `Escape`; `0` unlabeled buttons; `NotificationBell` lacks `Escape`, analytics chart lacks text/table data. |
| **Error handling** | 7 | 7 | 7 | 7 | Inline error alerts and `401` single-flight refresh work; some pages show minimal inline retry affordances. |
| **Overall UX** | **5.9** | **7.4** | **7.3** | **6.7** | Cohesive desktop B2B operations core, held back by Buyer shell gap and mobile ergonomics. |

---

## E. Findings

### `UX-01` — No Dedicated Buyer App Shell or Overview Route
- **Severity:** High
- **Role / Route:** Buyer (`/buyer/rfqs`, `/buyer/orders`, `/buyer/cart`, `/buyer/checkout`, `/buyer/addresses`, `/buyer/messages`)
- **Viewport:** All (`1440×900` down to `375×812`)
- **Evidence:** `docs/dashboard-ux-evidence/buyer-rfqs-desktop.png`, `buyer-orders-mobile.png`
- **Source:** `frontend/components/platform/PlatformShell.tsx:11-32`
- **Expected vs Actual:** Authenticated buyers should have a dedicated workspace shell and `/buyer` overview matching Partner/Admin/Government; instead, `PlatformShell` falls through to `MarketingShell` with marketing header/footer.
- **Impact:** Disjointed B2B procurement experience and loss of persistent navigation between RFQs, Orders, Cart, Addresses, and Messages.
- **Recommendation:** Introduce a `BuyerAppShell` + `BuyerSidebarNav` and `/buyer` overview page.

### `UX-02` — Horizontal Page Overflow on All Buyer Routes at `1024×768` and `1280×800`
- **Severity:** High
- **Role / Route:** Buyer (all 6 tested `/buyer/*` routes)
- **Viewport:** `1280×800` (`scrollW: 1319`), `1024×768` (`scrollW: 1061`)
- **Evidence:** Playwright viewport audit (`overflowX: true` on 12/36 Buyer checks)
- **Source:** `frontend/components/marketing/MarketingHeader.tsx`, `frontend/components/platform/PlatformShell.tsx:31`
- **Impact:** Persistent horizontal scrollbar on standard laptop screens.
- **Recommendation:** Fix `MarketingHeader` flex/overflow at `1024px–1280px` and move `/buyer/*` into a dedicated `BuyerAppShell`.

### `UX-03` — Mobile Sidebar Collapses 13–15 Links Into a Blind Horizontal Scroll Strip
- **Severity:** High
- **Role / Route:** Partner (`/partner/*`), Admin (`/admin/*`), Government (`/government/*`)
- **Viewport:** `768×1024`, `390×844`, `375×812`
- **Evidence:** `docs/dashboard-ux-evidence/partner-overview-mobile.png`, `admin-verification-mobile.png`
- **Source:** `frontend/components/platform/PartnerAppShell.tsx:51-54`, `AdminAppShell.tsx:50-53`, `frontend/app/styles/platform.css:8651-8815`
- **Impact:** Users on mobile cannot see group headers or items beyond the first 3 pills without blind horizontal scrolling.
- **Recommendation:** Add a topbar menu toggle opening a slide-over mobile navigation drawer with `Escape`/backdrop close and focus management.

### `UX-04` — Buyer Orders Table Clips Horizontally on Mobile (Inconsistent With Partner Orders)
- **Severity:** High
- **Role / Route:** Buyer (`/buyer/orders`)
- **Viewport:** `390×844`, `375×812`
- **Evidence:** `docs/dashboard-ux-evidence/buyer-orders-mobile.png` vs `partner-orders-mobile.png`
- **Source:** `frontend/app/(platform)/buyer/orders/page.tsx`
- **Impact:** Payment status, order total, and `View` action are clipped off-screen on mobile.
- **Recommendation:** Adopt the same responsive stacked-card pattern used in `partner/orders` below `768px`.

### `UX-05` — Floating `Ask Garud` Launcher Overlaps Mobile CTAs and Loses Label/Icon on Partner Mobile
- **Severity:** Medium
- **Role / Route:** Partner (`/partner`, `/partner/orders`), Buyer (`/buyer/orders`)
- **Viewport:** `390×844`, `375×812`
- **Evidence:** `docs/dashboard-ux-evidence/partner-overview-mobile.png`, `partner-orders-mobile.png`, `buyer-orders-mobile.png`
- **Source:** `frontend/components/assistant/DroneAssistantWidget.tsx:291, 404`
- **Impact:** Covers the `View` button on `partner/orders` and renders as an unlabeled dark-green pill on Partner mobile.
- **Recommendation:** Ensure the icon remains visible on `<640px`, add bottom padding to mobile main containers, or tuck the assistant trigger into the mobile header/menu.

### `UX-06` — `Admin Orders` Mobile Header Squeezed Beside CTA & Mixed Emoji Icons
- **Severity:** Medium
- **Role / Route:** Admin (`/admin/orders`)
- **Viewport:** `390×844`, `375×812`
- **Evidence:** `docs/dashboard-ux-evidence/admin-orders-mobile.png`
- **Source:** `frontend/app/(platform)/admin/orders/page.tsx:111-138, 308`
- **Impact:** Title wraps into 3 narrow lines beside `GMV & RFQ analytics →`, and emoji icons (`📦`, `⏳`, `💳`) clash with Bootstrap Icons used elsewhere.
- **Recommendation:** Stack `PlatformPageHeader` actions below the title on `<640px` and replace emojis with `bi-*` icons.

### `UX-07` — Empty Table Renders Clipped `<thead>` Instead of `EmptyState`
- **Severity:** Medium
- **Role / Route:** Admin (`/admin/applications`)
- **Viewport:** `390×844`
- **Evidence:** `docs/dashboard-ux-evidence/admin-verification-mobile.png`
- **Source:** `frontend/app/(platform)/admin/applications/page.tsx`, `frontend/components/platform/DataTable.tsx:35-37`
- **Impact:** Empty filter states show clipped column headers (`COMPANY | OWNER | STATUS | DOCS | SU...`) above a bare text line.
- **Recommendation:** Pass `EmptyState` to `DataTable`'s `empty` prop when `rows.length === 0`.

### `UX-08` — `GovernmentSidebarNav` Highlights Two Links Simultaneously & Drops Shell on `/buyer/*`
- **Severity:** Medium
- **Role / Route:** Government (`/government/dashboard`)
- **Viewport:** All
- **Evidence:** `docs/dashboard-ux-evidence/government-dashboard-desktop.png`
- **Source:** `frontend/components/platform/GovernmentSidebarNav.tsx:52-57`, `frontend/components/platform/PlatformShell.tsx:15-29`
- **Impact:** Both `My work` and `Browse opportunities` appear active at `/government/dashboard`, and clicking `My RFQs`/`My orders`/`Cart` exits `GovernmentAppShell`.
- **Recommendation:** Set `exact: true` on `/government` in `GovernmentSidebarNav` and keep `GovernmentAppShell` active for `GOVERNMENT` users on `/buyer/*`.

### `UX-09` — `PartnerAppShell` Lacks Shell-Level `<RequireAuth>` Guard & Omits `/partner/activity`
- **Severity:** Medium
- **Role / Route:** Partner (`/partner/*`)
- **Viewport:** All
- **Source:** `frontend/components/platform/PartnerAppShell.tsx:10-62`, `PartnerSidebarNav.tsx:8-47`
- **Impact:** Unauthenticated/wrong-role users briefly see Partner chrome before page-level redirects; `/partner/activity` is unreachable from the sidebar.
- **Recommendation:** Mirror `AdminAppShell`'s `<RequireAuth>` pattern in `PartnerAppShell` and add `/partner/activity` to `PartnerSidebarNav`.

### `UX-10` — Analytics Visualizations Lack Axis Labels, Tooltips & Screen-Reader Data; `NotificationBell` Lacks `Escape`
- **Severity:** Medium
- **Role / Route:** Partner (`/partner/analytics`), All Authenticated (`NotificationBell`)
- **Viewport:** All
- **Evidence:** `docs/dashboard-ux-evidence/partner-analytics-desktop.png`
- **Source:** `frontend/app/(platform)/partner/analytics/page.tsx`, `frontend/components/platform/NotificationBell.tsx:45-54`
- **Impact:** Bar chart cannot be read quantitatively without axes/tooltips or an accessible data table; keyboard users cannot close the notification dropdown with `Escape`.
- **Recommendation:** Add axis labels, hover/focus tooltips, and `sr-only` table summaries to analytics charts, and add `Escape` key handling + `aria-expanded` to `NotificationBell`.

---

## F. Positive Findings

- **Genuine End-to-End Backend Integration:** Every inspected KPI, queue count, table, and analytics metric is wired to live NestJS/Prisma endpoints (zero fake/mock dashboard widgets).
- **Accessible Modal Architecture (`ConfirmDialog.tsx`):** Implements focus trapping, `Escape` dismissal, `document.body.style.overflow = 'hidden'`, and focus restoration on close.
- **Clean Heading & Button Accessibility:** All 190 viewport checks across 25 routes reported `h1Count === 1` and `unlabeledBtns === 0`.
- **Strong Partner Orders Mobile UX (`partner-orders-mobile.png`):** Stacked mobile order cards clearly surface order ID, buyer, statuses, date, INR formatting (`₹2,85,000`), and `View` CTA.
- **Reduced Motion Support (`platform.css:79-86`):** Global `@media (prefers-reduced-motion: reduce)` rule is present.

---

## G. Design System Recommendations

- **Existing Reusable Primitives:** `PlatformPageHeader`, `DataTable`, `ConfirmDialog`, `StatusBadge`, `EmptyState`, `PlatformLoading`, `FormField`, `Button`, `SectionTabs`.
- **Standardize:**
  1. Adopt `BuyerAppShell` alongside `PartnerAppShell`, `AdminAppShell`, and `GovernmentAppShell` using one shared `AppShellFrame` (topbar + responsive slide-over drawer + sidebar).
  2. Standardize mobile table-to-card rendering inside `DataTable` so `buyer/orders`, `buyer/rfqs`, and `admin/*` match `partner/orders`.
  3. Replace emoji icons in `admin/orders/page.tsx` with Bootstrap Icons (`bi-*`) and replace plain bullet lists in `partner/analytics` and `government/dashboard` with shared `MetricCard` / `QuickLinkGrid` components.
  4. Split `platform.css` (9,608 lines) into `tokens.css`, `shell.css`, `tables.css`, and `forms.css` while preserving GarudHub's existing palette (`#1e3a29`, `#e06d00`, `#0284c7`, `#f8fafc`).

---

## H. Prioritized UX Roadmap

- **UX-P0:** None (no critical workflow is completely blocked on desktop; all P0 security/auth/payment flows are functional).
- **UX-P1 (Major Workflow / Mobile Usability):**
  1. **Add Mobile Navigation Drawer to `PartnerAppShell`, `AdminAppShell`, `GovernmentAppShell`** (`PartnerAppShell.tsx`, `AdminAppShell.tsx`, `GovernmentAppShell.tsx`, `platform.css`) — **Complexity: Medium**.
  2. **Create `BuyerAppShell` + `/buyer` Overview & Fix `MarketingHeader` `1024px–1280px` Overflow** (`PlatformShell.tsx`, `MarketingHeader.tsx`, new `BuyerAppShell.tsx`) — **Complexity: Medium**.
  3. **Convert `buyer/orders` and `buyer/rfqs` to Stacked Mobile Cards** (`buyer/orders/page.tsx`, `buyer/rfqs/page.tsx`, `DataTable.tsx`) — **Complexity: Low**.
- **UX-P2 (Consistency & Accessibility):**
  4. **Fix `Ask Garud` Mobile Overlap & Missing Icon** (`DroneAssistantWidget.tsx`, `platform.css`) — **Complexity: Low**.
  5. **Fix `GovernmentSidebarNav` Active State (`exact: true`) & Keep Shell on `/buyer/*`** (`GovernmentSidebarNav.tsx`, `PlatformShell.tsx`) — **Complexity: Low**.
  6. **Stack `PlatformPageHeader` Actions on Mobile & Replace Emojis in `admin/orders`** (`PlatformPageHeader.tsx`, `admin/orders/page.tsx`) — **Complexity: Low**.
  7. **Use `EmptyState` in `admin/applications` & Add `Escape` Handler to `NotificationBell`** (`admin/applications/page.tsx`, `NotificationBell.tsx`) — **Complexity: Low**.
- **UX-P3 (Visual Polish & Performance):**
  8. **Add Axes/Tooltips/Accessible Table to `partner/analytics` Chart & Balance 5-Col KPI Grids** (`partner/analytics/page.tsx`, `partner/page.tsx`, `admin/page.tsx`) — **Complexity: Medium**.
  9. **Split `platform.css` & Migrate Read-Only Overviews to RSC Streaming** (`platform.css`, dashboard `page.tsx` files) — **Complexity: High**.

---

## I. Verification Evidence

- **MCPs Used:** Serena (`garud-p0-remediation` route/symbol discovery), Playwright (isolated servers: backend `PORT=3002`, frontend `PORT=3003`), Vercel (`list_projects` — 0 GarudHub projects), Sentry (`find_projects` in `fixmyplatform` — `[]`), GitHub (`list_commits` — `401 Bad credentials`, used local `git` instead).
- **Viewports Tested:** `1440×900`, `1280×800`, `1024×768`, `768×1024`, `390×844`, `375×812`.
- **Routes Visited in Playwright:** 25 routes across Buyer (6), Partner (8), Admin (9), Government (2) = **150+ viewport checks**, **0** runtime 5xx errors, **0** hydration warnings.
- **Screenshots Captured (24):** `docs/dashboard-ux-evidence/{buyer-rfqs,buyer-rfq-new,buyer-orders,partner-overview,partner-orders,partner-catalog,partner-analytics,admin-overview,admin-verification,admin-orders,admin-users,government-dashboard}-{desktop,mobile}.png`.
- **Environment Limitations:** Sentry has no configured project (`[]`); GitHub MCP token returned `401 Bad credentials`.

---

## Final Decision

- **Buyer:** **DASHBOARD UX NEEDS IMPROVEMENT** — Lacks dedicated app shell/overview, overflows horizontally at `1024×768` and `1280×800`, and clips order tables on mobile.
- **Partner:** **DASHBOARD UX NEEDS IMPROVEMENT** — Strong desktop layout and mobile order cards, but mobile navigation is a 15-item horizontal scroll strip and `Ask Garud` overlaps mobile CTAs.
- **Admin:** **DASHBOARD UX NEEDS IMPROVEMENT** — Strong desktop queue triage, but mobile navigation strip, squeezed `admin/orders` header, and clipped empty `<thead>` need fixes.
- **Government:** **DASHBOARD UX NEEDS IMPROVEMENT** — Clean empty state and focused shell, but `Browse opportunities` double-highlights and clicking `My RFQs` drops the shell.
- **Overall:** **DASHBOARD UX NEEDS IMPROVEMENT — significant usability issues remain.**
