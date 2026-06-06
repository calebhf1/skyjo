'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Player, Game } from '@/lib/types';

export default function ResultsPage() {
  const { gameId } = useParams<{ gameId: string }>();
  const router = useRouter();
  const [players, setPlayers] = useState<Player[]>([]);
  const [scores, setScores] = useState<Record<string, number[]>>({});
  const [myId, setMyId] = useState<string | null>(null);

  useEffect(() => {
    setMyId(sessionStorage.getItem(`player_${gameId}`));
    Promise.all([
      supabase.from('games').select('*').eq('id', gameId).single(),
      supabase.from('players').select('*').eq('game_id', gameId).order('seat'),
    ]).then(([{ data: g }, { data: ps }]) => {
      if (g) setScores((g as Game).scores);
      if (ps) setPlayers(ps as Player[]);
    });
  }, [gameId]);

  const standings = players.map(p => ({
    player: p,
    total: (scores[p.id] ?? []).reduce((a, b) => a + b, 0),
    rounds: scores[p.id] ?? [],
  })).sort((a, b) => a.total - b.total);

  const winner = standings[0]?.player;
  const medals = ['🥇', '🥈', '🥉'];

  return (
    <main style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem' }}>
      <div style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 16,
        padding: '2rem',
        width: '100%',
        maxWidth: 480,
        textAlign: 'center',
      }}>
        <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>🏆</div>
        <h1 style={{ fontFamily: 'var(--font-display)', fontSize: '1.75rem', fontWeight: 800, marginBottom: '0.25rem' }}>
          {winner?.name} wins!
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '2rem' }}>Final Standings</p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '2rem', textAlign: 'left' }}>
          {standings.map(({ player, total, rounds }, i) => (
            <div key={player.id} style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              padding: '0.75rem 1rem',
              background: player.id === myId ? 'rgba(232,200,74,0.08)' : 'var(--surface2)',
              borderRadius: 8,
              border: player.id === myId ? '1px solid var(--accent)' : '1px solid transparent',
            }}>
              <span style={{ fontSize: '1.25rem', width: 30 }}>{medals[i] ?? `#${i + 1}`}</span>
              <span style={{ flex: 1, fontFamily: 'var(--font-display)', fontWeight: 600 }}>{player.name}</span>
              <span style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>{rounds.join(', ')}</span>
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.1rem', color: i === 0 ? 'var(--success)' : 'var(--text)' }}>{total}</span>
            </div>
          ))}
        </div>

        <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => router.push('/')}>
          New Game
        </button>
      </div>
    </main>
  );
}
