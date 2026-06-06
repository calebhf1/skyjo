'use client';
import { useEffect, useState, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Player } from '@/lib/types';

export default function LobbyPage() {
  const { gameId } = useParams<{ gameId: string }>();
  const router = useRouter();
  const [players, setPlayers] = useState<Player[]>([]);
  const [myId, setMyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [notifStatus, setNotifStatus] = useState<'idle' | 'granted' | 'denied'>('idle');

  const gameUrl = typeof window !== 'undefined' ? `${window.location.origin}/join/${gameId}` : '';

  useEffect(() => {
    const id = sessionStorage.getItem(`player_${gameId}`);
    setMyId(id);

    // Load initial players
    supabase
      .from('players')
      .select('*')
      .eq('game_id', gameId)
      .order('seat')
      .then(({ data }) => {
        if (data) setPlayers(data as Player[]);
      });

    // Subscribe to player joins
    const channel = supabase
      .channel(`lobby-${gameId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'players', filter: `game_id=eq.${gameId}` }, () => {
        supabase.from('players').select('*').eq('game_id', gameId).order('seat').then(({ data }) => {
          if (data) setPlayers(data as Player[]);
        });
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'games', filter: `id=eq.${gameId}` }, (payload) => {
        if (payload.new.status === 'playing') {
          router.push(`/game/${gameId}`);
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [gameId, router]);

  const copyLink = async () => {
    await navigator.clipboard.writeText(gameUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const enableNotifications = useCallback(async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js');
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { setNotifStatus('denied'); return; }
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      });
      await fetch('/api/push', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: myId, subscription: sub.toJSON() }),
      });
      setNotifStatus('granted');
    } catch (e) {
      console.error(e);
      setNotifStatus('denied');
    }
  }, [myId]);

  async function startGame() {
    setLoading(true);
    await fetch('/api/game/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gameId, playerId: myId }),
    });
    setLoading(false);
  }

  const isHost = players[0]?.id === myId;

  return (
    <main style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
      <div style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: '16px',
        padding: '2rem',
        width: '100%',
        maxWidth: '480px',
        boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
      }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.8rem', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Game Code</p>
          <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '3rem', fontWeight: 800, color: 'var(--accent)', letterSpacing: '0.2em' }}>
            {gameId}
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Share this code with friends to join</p>
        </div>

        {/* Copy link */}
        <button className="btn btn-secondary" onClick={copyLink} style={{ width: '100%', marginBottom: '1.5rem' }}>
          {copied ? '✓ Copied!' : '📋 Copy Invite Link'}
        </button>

        {/* Players list */}
        <div style={{ marginBottom: '1.5rem' }}>
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '0.8rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '0.75rem' }}>
            Players ({players.length}/6)
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {players.map((p, i) => (
              <div key={p.id} style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.75rem 1rem',
                background: 'var(--surface2)',
                borderRadius: '8px',
                border: p.id === myId ? '1px solid var(--accent)' : '1px solid transparent',
              }}>
                <span style={{ fontSize: '1.2rem' }}>{['👑', '🎯', '🃏', '🎲', '🎪', '🌟'][i]}</span>
                <span style={{ flex: 1, fontFamily: 'var(--font-display)', fontWeight: 600 }}>{p.name}</span>
                {i === 0 && <span style={{ fontSize: '0.7rem', color: 'var(--accent)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Host</span>}
                {p.id === myId && <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>you</span>}
              </div>
            ))}
            {players.length < 2 && (
              <div style={{ padding: '0.75rem 1rem', borderRadius: '8px', border: '1px dashed var(--border)', color: 'var(--text-muted)', fontSize: '0.85rem', textAlign: 'center' }}>
                Waiting for more players…
              </div>
            )}
          </div>
        </div>

        {/* Notifications */}
        {notifStatus === 'idle' && (
          <button className="btn btn-secondary" onClick={enableNotifications} style={{ width: '100%', marginBottom: '1rem', fontSize: '0.85rem' }}>
            🔔 Enable turn notifications
          </button>
        )}
        {notifStatus === 'granted' && (
          <p style={{ textAlign: 'center', color: 'var(--success)', fontSize: '0.85rem', marginBottom: '1rem' }}>✓ Notifications enabled</p>
        )}
        {notifStatus === 'denied' && (
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '1rem' }}>Notifications blocked — you'll need to check the tab manually</p>
        )}

        {/* Start button (host only) */}
        {isHost && (
          <button
            className="btn btn-primary"
            onClick={startGame}
            disabled={loading || players.length < 2}
            style={{ width: '100%' }}
          >
            {loading ? 'Starting…' : players.length < 2 ? 'Need at least 2 players' : 'Start Game →'}
          </button>
        )}
        {!isHost && (
          <p style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
            Waiting for the host to start…
          </p>
        )}
      </div>
    </main>
  );
}
