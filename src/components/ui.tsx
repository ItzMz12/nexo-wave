import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Loader2, X } from 'lucide-react';
import { hueFor, initials } from '../lib/format';
import { rankTone } from '../../shared/ranks';

/* ---------------------------------------------------------------- */
/* Spinner                                                           */
/* ---------------------------------------------------------------- */

export function Spinner({ size = 18 }: { size?: number }) {
  return <Loader2 size={size} className="spin" aria-hidden="true" />;
}

export function PageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="page-loader" role="status">
      <Spinner size={24} />
      <span>{label}</span>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Avatar                                                            */
/* ---------------------------------------------------------------- */

export function Avatar({
  name,
  src = '',
  size = 'md',
  className = '',
}: {
  name: string;
  src?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const hue = hueFor(name.toLowerCase());
  if (src) {
    return (
      <span className={`avatar avatar-${size} avatar-photo ${className}`} aria-hidden="true">
        <img src={src} alt="" loading="lazy" />
      </span>
    );
  }
  return (
    <span
      className={`avatar avatar-${size} ${className}`}
      style={{
        background: `linear-gradient(140deg, hsl(${hue} 52% 40%), hsl(${(hue + 38) % 360} 58% 27%))`,
      }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

/** Small coloured label for an assigned member rank, like Developer or VIP. */
export function RankTag({ rank, className = '' }: { rank?: string | null; className?: string }) {
  const label = (rank ?? '').trim();
  if (!label) return null;
  return <span className={`rank-tag rank-tone-${rankTone(label)} ${className}`}>{label}</span>;
}

/* ---------------------------------------------------------------- */
/* Badge                                                             */
/* ---------------------------------------------------------------- */

type BadgeTone = 'neutral' | 'ok' | 'warn' | 'danger' | 'accent' | 'info' | 'violet';

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return <span className={`badge badge-${tone} ${className}`}>{children}</span>;
}

/* ---------------------------------------------------------------- */
/* Modal                                                             */
/* ---------------------------------------------------------------- */

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
}) {
  const titleId = useId();
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const previousFocus = document.activeElement as HTMLElement | null;
    cardRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={cardRef}
        className={`modal-card modal-${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="modal-head">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description && <p className="modal-desc">{description}</p>}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close dialog">
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- */
/* Inline notice                                                     */
/* ---------------------------------------------------------------- */

export function Notice({
  tone = 'info',
  children,
  className = '',
}: {
  tone?: 'info' | 'warn' | 'danger' | 'ok';
  children: ReactNode;
  className?: string;
}) {
  return <div className={`notice notice-${tone} ${className}`}>{children}</div>;
}
