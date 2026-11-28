'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/', label: 'Studio' },
  { href: '/tracker', label: 'Tracker' },
  { href: '/profile', label: 'Profile' },
];

export default function Nav() {
  const path = usePathname();
  if (path === '/login') return null;
  return (
    <header className="topbar no-print">
      <div className="brand">
        Resume<span>Studio</span>
      </div>
      <nav className="nav">
        {LINKS.map((l) => (
          <Link key={l.href} href={l.href} className={path === l.href ? 'active' : undefined}>
            {l.label}
          </Link>
        ))}
        <button
          type="button"
          onClick={async () => {
            await fetch('/api/logout', { method: 'POST' });
            window.location.href = '/login';
          }}
        >
          Log out
        </button>
      </nav>
    </header>
  );
}
