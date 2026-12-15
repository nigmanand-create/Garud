'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuth } from '@/components/platform/AuthProvider';
import { NotificationBell } from '@/components/platform/NotificationBell';
import { LOGO_URL } from '@/components/marketing/marketing-site';

export type AppShellTopbarLink = {
  href: string;
  label: string;
  icon: string;
};

export type AppShellFrameProps = {
  variant?: 'partner' | 'admin';
  homeHref: string;
  homeAriaLabel?: string;
  brandTitle: string;
  brandSubtitle: string;
  navLabel: string;
  sidebar: ReactNode;
  topbarLinks?: AppShellTopbarLink[];
  loginHref: string;
  children: ReactNode;
  assistantWidget?: ReactNode;
};

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusable(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute('disabled') && el.tabIndex !== -1,
  );
}

/**
 * Shared dashboard shell with sticky topbar, desktop sidebar, and an accessible
 * mobile slide-over navigation drawer.
 */
export function AppShellFrame({
  variant = 'partner',
  homeHref,
  homeAriaLabel,
  brandTitle,
  brandSubtitle,
  navLabel,
  sidebar,
  topbarLinks = [],
  loginHref,
  children,
  assistantWidget,
}: AppShellFrameProps) {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerId = useId();
  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const wasOpenRef = useRef(false);

  const prefix =
    variant === 'admin' ? 'platform-admin-app' : 'platform-partner-app';

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        menuBtnRef.current?.focus();
      }
      return;
    }

    wasOpenRef.current = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeDrawer();
        return;
      }
      if (e.key !== 'Tab' || !drawerRef.current) return;
      const focusable = getFocusable(drawerRef.current);
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;

      if (e.shiftKey) {
        if (active === first || !drawerRef.current.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [drawerOpen, closeDrawer]);

  return (
    <div className={`${prefix} page-platform`}>
      <a className="visually-hidden-focusable" href="#main-content">
        Skip to main content
      </a>

      <header className={`${prefix}-topbar`}>
        <div className={`${prefix}-topbar-inner`}>
          <div className={`${prefix}-topbar-brand`}>
            <button
              ref={menuBtnRef}
              type="button"
              className="platform-app-menu-btn"
              aria-expanded={drawerOpen}
              aria-controls={drawerId}
              aria-label="Open navigation menu"
              onClick={() => setDrawerOpen((v) => !v)}
            >
              <i className="bi bi-list" aria-hidden />
            </button>
            <Link
              href={homeHref}
              className={
                variant === 'admin'
                  ? 'platform-admin-app-logo-mark'
                  : 'platform-partner-app-logo'
              }
              aria-label={homeAriaLabel}
            >
              <img src={LOGO_URL} alt="" width={36} height={36} />
              {variant !== 'admin' && (
                <span>
                  <strong>{brandTitle}</strong>
                  <span className="platform-partner-app-logo-sub">
                    {brandSubtitle}
                  </span>
                </span>
              )}
            </Link>
            {variant === 'admin' && (
              <div className="platform-admin-app-logo-text">
                <span className="platform-admin-app-logo-title">
                  {brandTitle}
                </span>
                <span className="platform-admin-app-logo-sub">
                  {brandSubtitle}
                </span>
              </div>
            )}
          </div>

          <div className={`${prefix}-topbar-actions`}>
            {topbarLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`${prefix}-topbar-link`}
              >
                <i className={`bi ${item.icon}`} aria-hidden /> {item.label}
              </Link>
            ))}
            {user ? <NotificationBell /> : null}
            {user ? (
              <div className={`${prefix}-account`}>
                <span className={`${prefix}-account-email`} title={user.email}>
                  {user.email}
                </span>
                <button
                  type="button"
                  className="platform-btn platform-btn-sm"
                  onClick={() => void logout()}
                >
                  Sign out
                </button>
              </div>
            ) : (
              <Link href={loginHref} className="platform-btn platform-btn-sm">
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className={`${prefix}-frame`}>
        <aside className={`${prefix}-sidebar`} aria-label={`${navLabel} sidebar`}>
          {sidebar}
        </aside>
        <main className={`${prefix}-main`} id="main-content" role="main">
          <div className={`${prefix}-main-inner`}>{children}</div>
        </main>
      </div>

      {drawerOpen && (
        <div
          className="platform-app-drawer-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeDrawer();
          }}
        >
          <div
            ref={drawerRef}
            id={drawerId}
            className="platform-app-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={navLabel}
            onClick={(e) => {
              const target = e.target as HTMLElement;
              if (target.closest('a[href]')) {
                closeDrawer();
              }
            }}
          >
            <div className="platform-app-drawer-head">
              <div className="platform-app-drawer-brand">
                <strong>{brandTitle}</strong>
                {user?.email ? (
                  <span className="platform-app-drawer-user" title={user.email}>
                    {user.email}
                  </span>
                ) : (
                  <span className="platform-app-drawer-user">{brandSubtitle}</span>
                )}
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                className="platform-app-drawer-close"
                aria-label="Close navigation menu"
                onClick={closeDrawer}
              >
                <i className="bi bi-x-lg" aria-hidden />
              </button>
            </div>
            <div className="platform-app-drawer-body">{sidebar}</div>
          </div>
        </div>
      )}

      {assistantWidget}
    </div>
  );
}
