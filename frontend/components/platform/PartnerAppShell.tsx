'use client';

import { RequireAuth } from '@/components/platform/AuthProvider';
import { AppShellFrame } from '@/components/platform/AppShellFrame';
import { PartnerSidebarNav } from '@/components/platform/PartnerSidebarNav';
import { DroneAssistantWidget } from '@/components/assistant/DroneAssistantWidget';

function PartnerAppChrome({ children }: { children: React.ReactNode }) {
  return (
    <AppShellFrame
      variant="partner"
      homeHref="/partner"
      brandTitle="Partner Hub"
      brandSubtitle="GarudHub B2B"
      navLabel="Partner hub"
      sidebar={<PartnerSidebarNav />}
      topbarLinks={[
        { href: '/marketplace', label: 'Marketplace', icon: 'bi-shop' },
      ]}
      loginHref="/auth/login/partner"
      assistantWidget={<DroneAssistantWidget />}
    >
      {children}
    </AppShellFrame>
  );
}

export function PartnerAppShell({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth roles={['PARTNER']} loginIntent="partner">
      <PartnerAppChrome>{children}</PartnerAppChrome>
    </RequireAuth>
  );
}
