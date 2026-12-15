'use client';

import { usePathname } from 'next/navigation';
import { MarketingShell } from '@/components/marketing/MarketingShell';
import { PartnerAppShell } from '@/components/platform/PartnerAppShell';
import { AdminAppShell } from '@/components/platform/AdminAppShell';
import { GovernmentAppShell } from '@/components/platform/GovernmentAppShell';
import { BuyerAppShell } from '@/components/platform/BuyerAppShell';
import { useAuth } from '@/components/platform/AuthProvider';

/** Routes buyer/partner/admin/government into focused app chrome vs marketing site. */
export function PlatformShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '';
  const { user } = useAuth();

  const isGovernmentRoute =
    pathname === '/government' || pathname.startsWith('/government/');
  const isBuyerRoute =
    pathname === '/buyer' || pathname.startsWith('/buyer/');

  const governmentHubShell =
    user?.role === 'GOVERNMENT' && (isGovernmentRoute || isBuyerRoute);

  if (pathname.startsWith('/partner')) {
    return <PartnerAppShell>{children}</PartnerAppShell>;
  }

  if (pathname.startsWith('/admin')) {
    return <AdminAppShell>{children}</AdminAppShell>;
  }

  if (governmentHubShell) {
    return <GovernmentAppShell>{children}</GovernmentAppShell>;
  }

  if (isBuyerRoute) {
    return <BuyerAppShell>{children}</BuyerAppShell>;
  }

  return <MarketingShell>{children}</MarketingShell>;
}
