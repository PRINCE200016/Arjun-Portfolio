'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import Icon from './Icon';

const LINKS = [
  { href: '/', label: 'Dashboard', icon: 'dashboard' },
  { href: '/jobs', label: 'Find jobs', icon: 'jobs' },
  { href: '/tracker', label: 'Applications', icon: 'board' },
  { href: '/studio', label: 'Resume Studio', icon: 'studio' },
  { href: '/profile', label: 'Profile', icon: 'user' },
  { href: '/settings', label: 'Settings', icon: 'settings' },
];

export default function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  if (path === '/login') return null;

  const logout = async () => {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/login';
  };

  return (
    <aside className={`sidebar no-print${open ? ' open' : ''}`}>
      <div className="sidebar-head">
        <Link href="/" className="brand" onClick={() => setOpen(false)}>
          <span className="brand-mark" aria-hidden="true">R</span>
          <span>Resume<span className="brand-accent">Studio</span></span>
        </Link>
        <button type="button" className="icon-btn menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
          <Icon name={open ? 'x' : 'menu'} size={18} />
        </button>
      </div>
      <nav className="side-nav" aria-label="Main">
        {LINKS.map((l) => {
          const active = l.href === '/' ? path === '/' : path.startsWith(l.href);
          return (
            <Link key={l.href} href={l.href} className={`side-link${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined} onClick={() => setOpen(false)}>
              <Icon name={l.icon} size={17} />
              {l.label}
            </Link>
          );
        })}
      </nav>
      <button type="button" className="side-link side-logout" onClick={logout}>
        <Icon name="logout" size={17} />
        Log out
      </button>
    </aside>
  );
}
