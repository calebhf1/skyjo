'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function Home() {
  const router = useRouter();
  const [mode, setMode] = useState<'idle' | 'create' | 'join'>('idle');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function createGame() {
    if (!name.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/game/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hostName: name }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      // Store player id in session storage
      sessionStorage.setItem(`player_${data.gameId}`, data.playerId);
      router.push(`/lobby/${data.gameId}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  async function joinGame() {
    if (!name.trim() || !code.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/game/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameId: code.toUpperCase(), playerName: name }),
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
      {/* Title */}
      <div style={{ textAlign: 'center', marginBottom: '3rem', animation: 'fadeIn 0.5s ease' }}>
        <div style={{ fontSize: '3.5rem', fontFamily: 'var(--font-display)', fontWeight: 800, letterSpacing: '-0.02em', lineHeight: 1 }}>
          <span style={{ color: 'var(--accent)' }}>SKYJO</span>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.5em', display: 'block', letterSpacing: '0.3em', fontWeight: 400, marginTop: '0.25rem' }}>ACTION</span>
        </div>
        <p style={{ color: 'var(--text-muted)', marginTop: '1rem', fontFamily: 'var(--font-body)', fontSize: '0.9rem' }}>
          Play with friends — anywhere in the world
        </p>
      </div>

      {/* Card */}
      <div style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: '16px',
        padding: '2rem',
        width: '100%',
        maxWidth: '400px',
        boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
      }}>
        {mode === 'idle' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <button className="btn btn-primary" onClick={() => setMode('create')}>
              Create a Game
            </button>
            <button className="btn btn-secondary" onClick={() => setMode('join')}>
              Join a Game
            </button>
          </div>
        )}

        {mode === 'create' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', marginBottom: '0.5rem' }}>New Game</h2>
            <input
              className="input"
              placeholder="Your name"
              value={name}
              onChange={e => setName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && createGame()}
              autoFocus
              maxLength={20}
            />
            {error && <p style={{ color: 'var(--danger)', fontSize: '0.85rem' }}>{error}</p>}
            <button className="btn btn-primary" onClick={createGame} disabled={loading || !name.trim()}>
              {loading ? 'Creating…' : 'Create Game'}
            </button>
            <button className="btn btn-secondary" onClick={() => { setMode('idle'); setError(''); }}>Back</button>
          </div>
        )}

        {mode === 'join' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', marginBottom: '0.5rem' }}>Join Game</h2>
            <input
              className="input"
              placeholder="Game code (e.g. AB3XY)"
              value={code}
              onChange={e => setCode(e.target.value.toUpperCase())}
              maxLength={5}
              autoFocus
            />
            <input
              className="input"
              placeholder="Your name"
              value={name}
              onChange={e => setName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && joinGame()}
              maxLength={20}
            />
            {error && <p style={{ color: 'var(--danger)', fontSize: '0.85rem' }}>{error}</p>}
            <button className="btn btn-primary" onClick={joinGame} disabled={loading || !name.trim() || code.length !== 5}>
              {loading ? 'Joining…' : 'Join Game'}
            </button>
            <button className="btn btn-secondary" onClick={() => { setMode('idle'); setError(''); }}>Back</button>
          </div>
        )}
      </div>

      {/* Rules blurb */}
      <p style={{ color: 'var(--text-muted)', marginTop: '2rem', fontSize: '0.8rem', textAlign: 'center', maxWidth: '340px', lineHeight: 1.6 }}>
        2–6 players · Get the lowest score · Action cards shake things up · First to 100 loses
      </p>
    </main>
  );
}
