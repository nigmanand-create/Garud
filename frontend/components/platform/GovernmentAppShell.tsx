'use client';

import { AppShellFrame } from '@/components/platform/AppShellFrame';
import { GovernmentSidebarNav } from '@/components/platform/GovernmentSidebarNav';
import { DroneAssistantWidget } from '@/components/assistant/DroneAssistantWidget';

/**
 * Focused chrome for GOVERNMENT users on `/government` and `/buyer` journeys.
 * Guests and other roles still use MarketingShell on public `/government` URLs.
 */
export function GovernmentAppShell({ children }: { children: React.ReactNode }) {
  return (
    <AppShellFrame
      variant="partner"
      homeHref="/government/dashboard"
      brandTitle="Government hub"
      brandSubtitle="GarudHub"
      navLabel="Government hub"
      sidebar={<GovernmentSidebarNav />}
      topbarLinks={[
        { href: '/government', label: 'Opportunities', icon: 'bi-list-ul' },
        { href: '/marketplace', label: 'Marketplace', icon: 'bi-shop' },
      ]}
      loginHref="/auth/login/government"
      assistantWidget={<DroneAssistantWidget />}
    >
      {children}
    </AppShellFrame>
  );
}
