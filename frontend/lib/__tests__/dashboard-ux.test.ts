import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi, beforeEach } from 'vitest';

(globalThis as unknown as { React: typeof React }).React = React;

let mockPathname = '/buyer';
let mockUser: {
  id: string;
  email: string;
  role: string;
  accountType: string;
  organizationName: string;
} | null = {
  id: 'u1',
  email: 'buyer@garudhub.local',
  role: 'BUYER',
  accountType: 'BUYER_ENTERPRISE',
  organizationName: 'Demo Buyer',
};

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [k: string]: unknown;
  }) => React.createElement('a', { href, ...rest }, children),
}));

vi.mock('@/components/platform/AuthProvider', () => ({
  useAuth: () => ({ user: mockUser, loading: false, logout: vi.fn() }),
  RequireAuth: ({
    roles,
    children,
  }: {
    roles?: string[];
    children: React.ReactNode;
  }) => {
    if (!mockUser) {
      return React.createElement('div', { 'data-testid': 'auth-redirect' }, 'login');
    }
    if (roles && !roles.includes(mockUser.role)) {
      return React.createElement('div', { 'data-testid': 'auth-forbidden' }, 'forbidden');
    }
    return React.createElement(React.Fragment, null, children);
  },
}));

import { PlatformShell } from '@/components/platform/PlatformShell';
import { BuyerSidebarNav } from '@/components/platform/BuyerSidebarNav';
import { PartnerSidebarNav } from '@/components/platform/PartnerSidebarNav';
import { GovernmentSidebarNav } from '@/components/platform/GovernmentSidebarNav';
import { DataTable } from '@/components/platform/DataTable';
import { EmptyState } from '@/components/platform/EmptyState';
import { DroneAssistantWidget } from '@/components/assistant/DroneAssistantWidget';
import { NotificationBell } from '@/components/platform/NotificationBell';

describe('Dashboard UX Remediation regressions', () => {
  beforeEach(() => {
    mockPathname = '/buyer';
    mockUser = {
      id: 'u1',
      email: 'buyer@garudhub.local',
      role: 'BUYER',
      accountType: 'BUYER_ENTERPRISE',
      organizationName: 'Demo Buyer',
    };
  });

  it('routes /buyer/* to BuyerAppShell with mobile drawer button and overview nav', () => {
    mockPathname = '/buyer/orders';
    const html = renderToStaticMarkup(
      React.createElement(
        PlatformShell,
        null,
        React.createElement('div', null, 'orders-content'),
      ),
    );
    expect(html).toContain('Buyer Hub');
    expect(html).toContain('Open navigation menu');
    expect(html).toContain('href="/buyer"');
    expect(html).toContain('href="/buyer/orders"');
    expect(html).not.toContain('site-footer');
  });

  it('preserves GovernmentAppShell on /government/dashboard and /buyer/rfqs for GOVERNMENT role', () => {
    mockUser = {
      id: 'g1',
      email: 'gov@garudhub.local',
      role: 'GOVERNMENT',
      accountType: 'GOVERNMENT',
      organizationName: 'Gov Dept',
    };
    mockPathname = '/buyer/rfqs';
    const html = renderToStaticMarkup(
      React.createElement(
        PlatformShell,
        null,
        React.createElement('div', null, 'gov-rfqs'),
      ),
    );
    expect(html).toContain('Government hub');
    expect(html).not.toContain('Buyer Hub');
  });

  it('enforces RequireAuth in PartnerAppShell for non-PARTNER users', () => {
    mockPathname = '/partner';
    mockUser = {
      id: 'u1',
      email: 'buyer@garudhub.local',
      role: 'BUYER',
      accountType: 'BUYER_ENTERPRISE',
      organizationName: 'Demo Buyer',
    };
    const html = renderToStaticMarkup(
      React.createElement(
        PlatformShell,
        null,
        React.createElement('div', null, 'partner-secret'),
      ),
    );
    expect(html).toContain('auth-forbidden');
    expect(html).not.toContain('partner-secret');
  });

  it('includes /partner/activity in PartnerSidebarNav and marks active', () => {
    mockPathname = '/partner/activity';
    const html = renderToStaticMarkup(React.createElement(PartnerSidebarNav));
    expect(html).toContain('href="/partner/activity"');
    expect(html).toContain('aria-current="page"');
  });

  it('highlights only My work on /government/dashboard and Browse opportunities on /government/[id]', () => {
    mockPathname = '/government/dashboard';
    const dashHtml = renderToStaticMarkup(React.createElement(GovernmentSidebarNav));
    const activeMatches = dashHtml.match(/aria-current="page"/g) ?? [];
    expect(activeMatches).toHaveLength(1);

    mockPathname = '/government/tender-123';
    const detailHtml = renderToStaticMarkup(React.createElement(GovernmentSidebarNav));
    expect(detailHtml).toContain('href="/government"');
    expect((detailHtml.match(/aria-current="page"/g) ?? []).length).toBe(1);
  });

  it('renders BuyerSidebarNav links cleanly', () => {
    mockPathname = '/buyer';
    const html = renderToStaticMarkup(React.createElement(BuyerSidebarNav));
    for (const href of [
      '/buyer',
      '/buyer/rfqs',
      '/buyer/orders',
      '/buyer/cart',
      '/buyer/addresses',
      '/buyer/messages',
    ]) {
      expect(html).toContain(`href="${href}"`);
    }
  });

  it('DataTable renders mobileCards + desktop view and omits thead when empty', () => {
    const withCards = renderToStaticMarkup(
      React.createElement(() =>
        DataTable({
          mobileCards: React.createElement('article', null, 'mobile-card'),
          children: React.createElement(
            React.Fragment,
            null,
            React.createElement(
              'thead',
              null,
              React.createElement('tr', null, React.createElement('th', null, 'Col')),
            ),
            React.createElement(
              'tbody',
              null,
              React.createElement('tr', null, React.createElement('td', null, 'Val')),
            ),
          ),
        }),
      ),
    );
    expect(withCards).toContain('platform-table-mobile-cards');
    expect(withCards).toContain('platform-table-desktop-view');

    const emptyHtml = renderToStaticMarkup(
      React.createElement(() =>
        DataTable({
          empty: React.createElement(EmptyState, {
            title: 'Nothing here',
            description: 'Empty.',
          }),
          children: React.createElement(
            React.Fragment,
            null,
            React.createElement(
              'thead',
              null,
              React.createElement('tr', null, React.createElement('th', null, 'Col')),
            ),
            React.createElement('tbody'),
          ),
        }),
      ),
    );
    expect(emptyHtml).toContain('Nothing here');
    expect(emptyHtml).not.toContain('<thead');
  });

  it('DroneAssistantWidget renders Bootstrap chat icon and accessible label', () => {
    const html = renderToStaticMarkup(React.createElement(DroneAssistantWidget));
    expect(html).toContain('bi bi-chat-dots');
    expect(html).not.toContain('ph-chat-circle-dots');
    expect(html).toContain('Ask Garud');
  });

  it('NotificationBell exposes aria-expanded and aria-controls', () => {
    const html = renderToStaticMarkup(React.createElement(NotificationBell));
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-controls=');
    expect(html).toContain('aria-label="Notifications"');
  });
});
