'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api/client';
import { RequireAuth } from '@/components/platform/AuthProvider';
import { PlatformPageHeader } from '@/components/platform/PlatformPageHeader';
import { DataTable } from '@/components/platform/DataTable';
import { StatusBadge } from '@/components/platform/StatusBadge';
import { EmptyState } from '@/components/platform/EmptyState';
import { CATEGORY_LABELS } from '@/lib/platform/labels';
import type { CatalogCategory, RfqStatus } from '@/lib/api/types';
import { ApiError } from '@/lib/api/types';

type RfqRow = {
  id: string;
  title: string;
  status: RfqStatus;
  category: CatalogCategory;
  createdAt: string;
  _count: { invites: number; quotations: number };
};

export default function BuyerRfqsPage() {
  return (
    <RequireAuth roles={['BUYER', 'GOVERNMENT']} loginIntent="buyer">
      <BuyerRfqsInner />
    </RequireAuth>
  );
}

function BuyerRfqsInner() {
  const [rows, setRows] = useState<RfqRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<RfqRow[]>('/rfq', { auth: true })
      .then(setRows)
      .catch((e) =>
        setError(e instanceof ApiError ? e.message : 'Failed to load RFQs'),
      );
  }, []);

  const list = rows ?? [];

  return (
    <>
      <PlatformPageHeader
        title="My RFQs"
        subtitle="Post requirements and compare quotations from verified partners."
        actions={
          <Link href="/buyer/rfqs/new" className="platform-btn platform-btn-cta">
            Post new RFQ
          </Link>
        }
      />
      {error && <div className="platform-card platform-error">{error}</div>}
      <DataTable
        className="platform-card"
        loading={rows === null && !error}
        loadingLabel="Loading RFQs…"
        aria-label="My RFQs"
        empty={
          rows !== null && list.length === 0 && !error ? (
            <EmptyState
              title="No RFQs yet"
              description="Post your first requirement to invite matched vendors and compare quotes in one place."
              primaryAction={{ label: 'Post new RFQ', href: '/buyer/rfqs/new' }}
              secondaryAction={{ label: 'Browse marketplace', href: '/marketplace' }}
            />
          ) : undefined
        }
        mobileCards={list.map((r) => (
          <article key={r.id} className="platform-card platform-partner-order-card">
            <div className="platform-partner-order-card-head">
              <strong className="platform-font-mono platform-text-sm">
                {r.id.slice(0, 8)}…
              </strong>
              <StatusBadge status={r.status} />
            </div>
            <p className="platform-text-sm">
              <strong>{r.title}</strong>
            </p>
            <div className="platform-partner-order-card-meta">
              <span className="platform-muted platform-text-xs">
                {CATEGORY_LABELS[r.category]}
              </span>
              <span className="platform-muted platform-text-xs">
                {new Date(r.createdAt).toLocaleDateString('en-IN')}
              </span>
              <span className="platform-muted platform-text-xs">
                {r._count.quotations} quotes
              </span>
            </div>
            <div className="platform-partner-order-card-foot">
              <span className="platform-muted platform-text-xs">
                {r._count.invites} invites
              </span>
              <Link href={`/buyer/rfqs/${r.id}`} className="platform-btn platform-btn-sm">
                View
              </Link>
            </div>
          </article>
        ))}
      >
        <thead>
          <tr>
            <th>Title</th>
            <th>Category</th>
            <th>Status</th>
            <th>Invites</th>
            <th>Quotes</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr key={r.id}>
              <td>{r.title}</td>
              <td>{CATEGORY_LABELS[r.category]}</td>
              <td><StatusBadge status={r.status} /></td>
              <td>{r._count.invites}</td>
              <td>{r._count.quotations}</td>
              <td className="platform-link-row">
                <Link href={`/buyer/rfqs/${r.id}`}>View</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </DataTable>
    </>
  );
}
