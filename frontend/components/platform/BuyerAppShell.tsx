'use client';

import { RequireAuth } from '@/components/platform/AuthProvider';
import { AppShellFrame } from '@/components/platform/AppShellFrame';
import { BuyerSidebarNav } from '@/components/platform/BuyerSidebarNav';
import { DroneAssistantWidget } from '@/components/assistant/DroneAssistantWidget';

function BuyerAppChrome({ children }: { children: React.ReactNode }) {
  return (
    <AppShellFrame
      variant="partner"
      homeHref="/buyer"
      brandTitle="Buyer Hub"
      brandSubtitle="GarudHub Procurement"
      navLabel="Buyer procurement"
      sidebar={<BuyerSidebarNav />}
      topbarLinks={[
        { href: '/marketplace', label: 'Marketplace', icon: 'bi-shop' },
      ]}
      loginHref="/auth/login/buyer"
      assistantWidget={<DroneAssistantWidget />}
    >
      {children}
    </AppShellFrame>
  );
}

/** Focused buyer workspace shell (sidebar + mobile drawer, no marketing chrome). */
export function BuyerAppShell({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth roles={['BUYER', 'GOVERNMENT']} loginIntent="buyer">
      <BuyerAppChrome>{children}</BuyerAppChrome>
    </RequireAuth>
  );
}
