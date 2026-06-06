'use client';
import { useState } from 'react';
import { useRouter, useParams } from 'next/navigation';

export default function JoinPage() {
  const { gameId } = useParams<{ gameId: string }>();
  const router = useRouter();
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function join() {
    if (!name.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/game/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameId, playerName: name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      sessionStorage.setItem(`player_${data.gameId}`, data.playerId);
      router.push(`/lobby/${data.gameId}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
      <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '2.5rem', color: 'var(--accent)' }}>SKYJO</div>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>You've been invited to game <strong style={{ color: 'var(--text)' }}>{gameId}</strong></p>
      </div>
      <div style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: '16px',
        padding: '2rem',
        width: '100%',
        maxWidth: '380px',
      }}>
        <h2 style={{ fontFamily: 'var(--font-display)', marginBottom: '1.25rem' }}>Enter your name</h2>
        <input
          className="input"
          placeholder="Your name"
          value={name}
          onChange={e => setName(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && join()}
          autoFocus
          maxLength={20}
          style={{ marginBottom: '1rem' }}
        />
        {error && <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginBottom: '1rem' }}>{error}</p>}
        <button className="btn btn-primary" onClick={join} disabled={loading || !name.trim()} style={{ width: '100%' }}>
          {loading ? 'Joining…' : 'Join Game →'}
        </button>
      </div>
    </main>
  );
}
