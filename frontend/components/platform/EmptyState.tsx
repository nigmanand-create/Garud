import Link from 'next/link';
import type { ReactNode } from 'react';

type EmptyAction =
  | { label: string; href: string }
  | { label: string; onClick: () => void };

type EmptyStateProps = {
  title: string;
  description: string;
  primaryAction?: EmptyAction;
  secondaryAction?: { label: string; href: string };
  icon?: ReactNode;
};

export function EmptyState({
  title,
  description,
  primaryAction,
  secondaryAction,
  icon,
}: EmptyStateProps) {
  return (
    <div className="platform-empty-state">
      {icon && <div className="platform-empty-state-icon" aria-hidden>{icon}</div>}
      <h3 className="platform-empty-state-title">{title}</h3>
      <p className="platform-empty-state-desc">{description}</p>
      {(primaryAction || secondaryAction) && (
        <div className="platform-empty-state-actions">
          {primaryAction &&
            ('href' in primaryAction ? (
              <Link href={primaryAction.href} className="platform-btn platform-btn-cta">
                {primaryAction.label}
              </Link>
            ) : (
              <button
                type="button"
                className="platform-btn platform-btn-cta"
                onClick={primaryAction.onClick}
              >
                {primaryAction.label}
              </button>
            ))}
          {secondaryAction && (
            <Link
              href={secondaryAction.href}
              className="platform-btn platform-btn-secondary"
            >
              {secondaryAction.label}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
