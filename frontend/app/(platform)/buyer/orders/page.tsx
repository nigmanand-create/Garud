'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api/client';
import { RequireAuth } from '@/components/platform/AuthProvider';
import { PlatformPageHeader } from '@/components/platform/PlatformPageHeader';
import { EmptyState } from '@/components/platform/EmptyState';
import { DataTable } from '@/components/platform/DataTable';
import { StatusBadge } from '@/components/platform/StatusBadge';
import { formatPrice } from '@/lib/platform/labels';
import type { OrderListItem } from '@/lib/api/types';
import { ApiError } from '@/lib/api/types';

export default function BuyerOrdersPage() {
  return (
    <RequireAuth roles={['BUYER', 'GOVERNMENT']} loginIntent="buyer">
      <BuyerOrdersInner />
    </RequireAuth>
  );
}

function BuyerOrdersInner() {
  const [rows, setRows] = useState<OrderListItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<OrderListItem[]>('/buyer/orders', { auth: true })
      .then(setRows)
      .catch((e) =>
        setError(e instanceof ApiError ? e.message : 'Failed to load orders'),
      );
  }, []);

  const list = rows ?? [];

  return (
    <>
      <PlatformPageHeader
        title="My orders"
        subtitle="Fixed-price marketplace purchases (pay offline until payment gateway is live)."
        actions={
          <Link href="/buyer/cart" className="platform-btn platform-btn-secondary">
            Cart
          </Link>
        }
      />
      {error && <div className="platform-card platform-error">{error}</div>}
      <DataTable
        className="platform-card"
        loading={rows === null && !error}
        loadingLabel="Loading orders…"
        aria-label="My orders"
        empty={
          rows !== null && list.length === 0 && !error ? (
            <EmptyState
              title="No orders yet"
              description="Place an order from the marketplace cart to see it here."
              primaryAction={{ label: 'Browse marketplace', href: '/marketplace' }}
            />
          ) : undefined
        }
        mobileCards={list.map((o) => (
          <article key={o.id} className="platform-card platform-partner-order-card">
            <div className="platform-partner-order-card-head">
              <strong className="platform-font-mono platform-text-sm">
                {o.id.slice(0, 8)}…
              </strong>
              <StatusBadge status={o.status} />
            </div>
            <p className="platform-text-sm">
              <strong>{o.vendorCompanyName}</strong>
            </p>
            <div className="platform-partner-order-card-meta">
              <StatusBadge status={o.fulfillmentStatus} />
              <StatusBadge status={o.paymentStatus} />
              <span className="platform-muted platform-text-xs">
                {new Date(o.placedAt).toLocaleDateString('en-IN')}
              </span>
            </div>
            <div className="platform-partner-order-card-foot">
              <span className="platform-text-sm">
                {formatPrice(false, o.totalInr)}
              </span>
              <Link href={`/buyer/orders/${o.id}`} className="platform-btn platform-btn-sm">
                View
              </Link>
            </div>
          </article>
        ))}
      >
        <thead>
          <tr>
            <th>Date</th>
            <th>Vendor</th>
            <th>Status</th>
            <th>Fulfillment</th>
            <th>Payment</th>
            <th>Total</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {list.map((o) => (
            <tr key={o.id}>
              <td>{new Date(o.placedAt).toLocaleDateString('en-IN')}</td>
              <td>{o.vendorCompanyName}</td>
              <td><StatusBadge status={o.status} /></td>
              <td><StatusBadge status={o.fulfillmentStatus} /></td>
              <td><StatusBadge status={o.paymentStatus} /></td>
              <td>{formatPrice(false, o.totalInr)}</td>
              <td className="platform-link-row">
                <Link href={`/buyer/orders/${o.id}`}>View</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
    </>
  );
}
