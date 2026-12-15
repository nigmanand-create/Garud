'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

type NavItem = { href: string; label: string; exact?: boolean; icon: string };

const groups: { title: string; items: NavItem[] }[] = [
  {
    title: 'Home',
    items: [
      { href: '/buyer', label: 'Overview', exact: true, icon: 'bi-speedometer2' },
    ],
  },
  {
    title: 'Procurement',
    items: [
      { href: '/buyer/rfqs', label: 'My RFQs', icon: 'bi-file-earmark-text' },
      { href: '/buyer/orders', label: 'My Orders', icon: 'bi-box-seam' },
      { href: '/buyer/cart', label: 'Cart', icon: 'bi-cart3' },
    ],
  },
  {
    title: 'Account',
    items: [
      { href: '/buyer/addresses', label: 'Saved Addresses', icon: 'bi-geo-alt' },
      { href: '/buyer/messages', label: 'Messages', icon: 'bi-chat-dots' },
    ],
  },
];

function isActive(pathname: string, item: NavItem): boolean {
  if (item.exact) return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function BuyerSidebarNav() {
  const pathname = usePathname() ?? '';

  return (
    <nav className="platform-partner-app-nav" aria-label="Buyer procurement">
      {groups.map((group) => (
        <div key={group.title} className="platform-partner-app-nav-group">
          <p className="platform-partner-app-nav-group-title">{group.title}</p>
          <ul className="platform-partner-app-nav-list">
            {group.items.map((item) => {
              const active = isActive(pathname, item);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`platform-partner-app-nav-link${active ? ' platform-partner-app-nav-link--active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                  >
                    <i className={`bi ${item.icon}`} aria-hidden />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
