'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import Icon from './Icon';
import { storeGet } from '@/lib/client';
import { todayKey, type StudyState } from '@/lib/studyPlan';

const LINKS = [
  { href: '/', label: 'Dashboard', icon: 'dashboard' },
  { href: '/jobs', label: 'Find jobs', icon: 'jobs' },
  { href: '/tracker', label: 'Applications', icon: 'board' },
  { href: '/studio', label: 'Resume Studio', icon: 'studio' },
  { href: '/interview', label: 'Interview prep', icon: 'flag' },
  { href: '/bank', label: 'Question bank', icon: 'bookmark' },
  { href: '/tests', label: 'Mock tests', icon: 'check' },
  { href: '/practice', label: 'Timed practice', icon: 'clock' },
  { href: '/stories', label: 'STAR stories', icon: 'mail' },
  { href: '/pack', label: 'Prep packs', icon: 'calendar' },
  { href: '/insights', label: 'Progress', icon: 'trend' },
  { href: '/prep', label: 'Project notes', icon: 'spark' },
  { href: '/profile', label: 'Profile', icon: 'user' },
  { href: '/settings', label: 'Settings', icon: 'settings' },
];

export default function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [studyDue, setStudyDue] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // Desktop: collapse the sidebar to an icon rail for focus. Remembered per browser; Ctrl+\ toggles it.
  useEffect(() => {
    setCollapsed(localStorage.getItem('rs:nav-collapsed') === '1');
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '\\') {
        e.preventDefault();
        setCollapsed((c) => {
          localStorage.setItem('rs:nav-collapsed', c ? '0' : '1');
          return !c;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleCollapsed = () => {
    localStorage.setItem('rs:nav-collapsed', collapsed ? '0' : '1');
    setCollapsed(!collapsed);
  };

  // Mobile: close the menu with Escape.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Study reminder: a dot on the Interview prep link, plus an optional browser notification
  // once a day when the daily goal is not reached after the chosen hour.
  useEffect(() => {
    if (path === '/login') return;
    let state: StudyState | null = null;
    const check = () => {
      if (!state) return;
      const done = state.activity?.[todayKey()] ?? 0;
      const due = done < (state.settings?.dailyGoal ?? 3);
      setStudyDue(due);
      const st = state.settings;
      if (!due || !st?.browserReminders || new Date().getHours() < st.reminderHour) return;
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      if (localStorage.getItem('rs:study-notified') === todayKey()) return;
      localStorage.setItem('rs:study-notified', todayKey());
      const n = new Notification('Interview prep reminder', {
        body: done ? `${done} of ${st.dailyGoal} topics done today. Finish your goal!` : `You have not studied today. Goal: ${st.dailyGoal} topics.`,
        tag: 'study-reminder',
      });
      n.onclick = () => { window.focus(); window.location.href = '/interview'; };
    };
    storeGet<StudyState>('study').then((x) => { state = x; check(); }).catch(() => {});
    const timer = setInterval(check, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [path]);

  if (path === '/login') return null;

  const logout = async () => {
    await fetch('/api/logout', { method: 'POST' });
    window.location.href = '/login';
  };

  return (
    <>
      {open && <div className="nav-backdrop" aria-hidden="true" onClick={() => setOpen(false)} />}
      <aside className={`sidebar no-print${open ? ' open' : ''}${collapsed ? ' collapsed' : ''}`}>
        <div className="sidebar-head">
          <Link href="/" className="brand" onClick={() => setOpen(false)} title="Resume Studio">
            <span className="brand-mark" aria-hidden="true">R</span>
            <span className="brand-text">Resume<span className="brand-accent">Studio</span></span>
          </Link>
          <button type="button" className="icon-btn menu-btn" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} onClick={() => setOpen(!open)}>
            <Icon name={open ? 'x' : 'menu'} size={18} />
          </button>
        </div>
        <div className="side-body">
        <nav className="side-nav" aria-label="Main">
          {LINKS.map((l) => {
            const active = l.href === '/' ? path === '/' : path.startsWith(l.href);
            return (
              <Link key={l.href} href={l.href} className={`side-link${active ? ' active' : ''}`} aria-current={active ? 'page' : undefined}
                title={collapsed ? l.label : undefined} onClick={() => setOpen(false)}>
                <Icon name={l.icon} size={18} />
                <span className="side-label">{l.label}</span>
                {l.href === '/interview' && studyDue && <span className="nav-dot" title="Daily study goal not reached" />}
              </Link>
            );
          })}
        </nav>
        <div className="side-foot">
          <button type="button" className="side-link side-collapse" onClick={toggleCollapsed}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} title={`${collapsed ? 'Expand' : 'Collapse'} sidebar (Ctrl+\\)`}>
            <Icon name="panel" size={18} />
            <span className="side-label">Collapse sidebar</span>
          </button>
          <button type="button" className="side-link side-logout" onClick={logout} title={collapsed ? 'Log out' : undefined}>
            <Icon name="logout" size={18} />
            <span className="side-label">Log out</span>
          </button>
        </div>
        </div>
      </aside>
    </>
  );
}
