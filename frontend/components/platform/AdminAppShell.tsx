'use client';

import { RequireAuth } from '@/components/platform/AuthProvider';
import { AppShellFrame } from '@/components/platform/AppShellFrame';
import { AdminSidebarNav } from '@/components/platform/AdminSidebarNav';

function AdminAppChrome({ children }: { children: React.ReactNode }) {
  return (
    <AppShellFrame
      variant="admin"
      homeHref="/admin"
      homeAriaLabel="Admin home"
      brandTitle="Operations Console"
      brandSubtitle="GarudHub Admin"
      navLabel="Admin operations"
      sidebar={<AdminSidebarNav />}
      topbarLinks={[
        { href: '/marketplace', label: 'Marketplace', icon: 'bi-shop' },
      ]}
      loginHref="/auth/login/admin"
    >
      {children}
    </AppShellFrame>
  );
}

/** Focused admin hub chrome (no marketing header/footer). */
export function AdminAppShell({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth roles={['PLATFORM_ADMIN']} loginIntent="admin">
      <AdminAppChrome>{children}</AdminAppChrome>
    </RequireAuth>
  );
}
