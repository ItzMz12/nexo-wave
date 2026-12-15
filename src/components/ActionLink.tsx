import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

const EXTERNAL = /^(https?:|mailto:|tel:)/i;

export function ActionLink({
  href,
  className = '',
  children,
  onClick,
}: {
  href: string;
  className?: string;
  children: ReactNode;
  onClick?: () => void;
}) {
  const target = href || '/';
  if (EXTERNAL.test(target)) {
    const newTab = /^https?:/i.test(target);
    return (
      <a
        href={target}
        className={className}
        onClick={onClick}
        {...(newTab ? { target: '_blank', rel: 'noreferrer noopener' } : {})}
      >
        {children}
      </a>
    );
  }
  return (
    <Link to={target} className={className} onClick={onClick}>
      {children}
    </Link>
  );
}
