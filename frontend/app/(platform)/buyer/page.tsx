'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api/client';
import { fetchCart } from '@/lib/api/cart';
import { RequireAuth, useAuth } from '@/components/platform/AuthProvider';
import { PlatformPageHeader } from '@/components/platform/PlatformPageHeader';
import { PlatformLoading } from '@/components/platform/PlatformLoading';
import { StatusBadge } from '@/components/platform/StatusBadge';
import { EmptyState } from '@/components/platform/EmptyState';
import { CATEGORY_LABELS, formatPrice } from '@/lib/platform/labels';
import type { CatalogCategory, OrderListItem, RfqStatus } from '@/lib/api/types';
import { ApiError } from '@/lib/api/types';

type RfqRow = {
  id: string;
  title: string;
  status: RfqStatus;
  category: CatalogCategory;
  createdAt: string;
  _count: { invites: number; quotations: number };
};

export default function BuyerOverviewPage() {
  return (
    <RequireAuth roles={['BUYER', 'GOVERNMENT']} loginIntent="buyer">
      <BuyerOverviewInner />
    </RequireAuth>
  );
}

function BuyerOverviewInner() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<OrderListItem[] | null>(null);
  const [rfqs, setRfqs] = useState<RfqRow[] | null>(null);
  const [cartCount, setCartCount] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<OrderListItem[]>('/buyer/orders', { auth: true }),
      apiRequest<RfqRow[]>('/rfq', { auth: true }),
      fetchCart().catch(() => ({ itemCount: 0 })),
    ])
      .then(([ordersData, rfqsData, cartData]) => {
        if (!active) return;
        setOrders(ordersData);
        setRfqs(rfqsData);
        setCartCount(cartData.itemCount);
      })
      .catch((e) => {
        if (!active) return;
        setError(
          e instanceof ApiError ? e.message : 'Failed to load procurement overview',
        );
      });
    return () => {
      active = false;
    };
  }, []);

  const loading = orders === null && rfqs === null && !error;
  const openRfqs = (rfqs ?? []).filter((r) => r.status === 'OPEN').length;
  const totalQuotes = (rfqs ?? []).reduce(
    (sum, r) => sum + (r._count?.quotations ?? 0),
    0,
  );
  const activeOrders = (orders ?? []).filter(
    (o) => o.status !== 'CANCELLED' && o.fulfillmentStatus !== 'FULFILLED',
  ).length;

  const recentOrders = (orders ?? []).slice(0, 5);
  const recentRfqs = (rfqs ?? []).slice(0, 5);

  return (
    <div className="platform-partner-form-page">
      <PlatformPageHeader
        title="Procurement overview"
        subtitle={
          user?.email
            ? `${user.email} — track active RFQs, quotations, and marketplace orders.`
            : 'Track active RFQs, quotations, and marketplace orders.'
        }
        actions={
          <div className="platform-link-row">
            <Link href="/buyer/rfqs/new" className="platform-btn platform-btn-cta">
              Post new RFQ
            </Link>
            <Link href="/marketplace" className="platform-btn platform-btn-secondary">
              Browse marketplace
            </Link>
          </div>
        }
      />

      {error && <div className="platform-card platform-error">{error}</div>}
      {loading && <PlatformLoading label="Loading procurement overview…" />}

      {!loading && (
        <>
          <section className="platform-card" aria-labelledby="buyer-kpi-heading">
            <h2 id="buyer-kpi-heading" className="platform-section-title">
              Procurement summary
            </h2>
            <div className="platform-kpi-grid platform-kpi-grid--balanced">
              <Link
                href="/buyer/orders"
                className={`platform-stat-tile${activeOrders > 0 ? ' platform-stat-tile--alert' : ''}`}
              >
                <span className="platform-stat-val">{activeOrders}</span>
                <span className="platform-stat-lbl">Active orders</span>
              </Link>
              <Link
                href="/buyer/rfqs"
                className={`platform-stat-tile${openRfqs > 0 ? ' platform-stat-tile--alert' : ''}`}
              >
                <span className="platform-stat-val">{openRfqs}</span>
                <span className="platform-stat-lbl">Open RFQs</span>
              </Link>
              <Link href="/buyer/rfqs" className="platform-stat-tile">
                <span className="platform-stat-val">{totalQuotes}</span>
                <span className="platform-stat-lbl">Quotations received</span>
              </Link>
              <Link href="/buyer/cart" className="platform-stat-tile">
                <span className="platform-stat-val">{cartCount}</span>
                <span className="platform-stat-lbl">Cart items</span>
              </Link>
            </div>
          </section>

          <section className="platform-card" aria-labelledby="buyer-recent-rfqs">
            <div className="platform-section-head">
              <h2 id="buyer-recent-rfqs" className="platform-section-title">
                Recent RFQs
              </h2>
              <Link href="/buyer/rfqs" className="platform-link">
                View all RFQs →
              </Link>
            </div>
            {recentRfqs.length === 0 ? (
              <EmptyState
                title="No RFQs yet"
                description="Post your first requirement to invite verified partners and compare quotes."
                primaryAction={{ label: 'Post new RFQ', href: '/buyer/rfqs/new' }}
              />
            ) : (
              <div className="platform-list-stack">
                {recentRfqs.map((r) => (
                  <article key={r.id} className="platform-summary-row">
                    <div className="platform-summary-row-main">
                      <strong>{r.title}</strong>
                      <span className="platform-muted platform-text-xs">
                        {CATEGORY_LABELS[r.category]} · {r._count.quotations} quotes
                      </span>
                    </div>
                    <div className="platform-summary-row-meta">
                      <StatusBadge status={r.status} />
                      <Link href={`/buyer/rfqs/${r.id}`} className="platform-btn platform-btn-sm">
                        View
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="platform-card" aria-labelledby="buyer-recent-orders">
            <div className="platform-section-head">
              <h2 id="buyer-recent-orders" className="platform-section-title">
                Recent orders
              </h2>
              <Link href="/buyer/orders" className="platform-link">
                View all orders →
              </Link>
            </div>
            {recentOrders.length === 0 ? (
              <EmptyState
                title="No orders yet"
                description="Place an order from the marketplace cart to track fulfillment and receipts here."
                primaryAction={{ label: 'Browse marketplace', href: '/marketplace' }}
              />
            ) : (
              <div className="platform-list-stack">
                {recentOrders.map((o) => (
                  <article key={o.id} className="platform-summary-row">
                    <div className="platform-summary-row-main">
                      <strong>{o.vendorCompanyName}</strong>
                      <span className="platform-muted platform-text-xs">
                        {new Date(o.placedAt).toLocaleDateString('en-IN')} ·{' '}
                        {formatPrice(false, o.totalInr)}
                      </span>
                    </div>
                    <div className="platform-summary-row-meta">
                      <StatusBadge status={o.status} />
                      <StatusBadge status={o.paymentStatus} />
                      <Link href={`/buyer/orders/${o.id}`} className="platform-btn platform-btn-sm">
                        View
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
