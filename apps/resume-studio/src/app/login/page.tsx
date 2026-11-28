'use client';

import { useState } from 'react';

export default function LoginPage() {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Login failed.');
      window.location.href = '/';
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <main className="login-wrap">
      <form className="card login-card" onSubmit={submit}>
        <h1 className="page-title">
          Resume<span style={{ color: 'var(--accent)' }}>Studio</span>
        </h1>
        <p className="page-sub">Private. Enter your password to continue.</p>
        <label className="label" htmlFor="pw">Password</label>
        <input
          id="pw"
          className="input"
          type="password"
          autoFocus
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && <div className="alert error">{error}</div>}
        <button className="btn primary" type="submit" disabled={busy || !password} style={{ marginTop: 14, width: '100%', justifyContent: 'center' }}>
          {busy ? <span className="spinner" /> : null} Log in
        </button>
      </form>
    </main>
  );
}
