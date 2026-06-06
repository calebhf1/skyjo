'use client';
import { Player } from '@/lib/types';

interface ScoreboardProps {
  players: Player[];
  scores: Record<string, number[]>;
  myId: string;
}

export function Scoreboard({ players, scores, myId }: ScoreboardProps) {
  const rounds = Math.max(...players.map(p => (scores[p.id] ?? []).length), 0);
  const totals = players.map(p => ({
    player: p,
    roundScores: scores[p.id] ?? [],
    total: (scores[p.id] ?? []).reduce((a, b) => a + b, 0),
  })).sort((a, b) => a.total - b.total);

  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '1.25rem', overflowX: 'auto' }}>
      <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '0.85rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: '1rem' }}>Scoreboard</h3>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
        <thead>
          <tr>
            <th style={{ textAlign: 'left', paddingBottom: '0.5rem', color: 'var(--text-muted)', fontWeight: 400, fontFamily: 'var(--font-body)' }}>Player</th>
            {Array.from({ length: rounds }, (_, i) => (
              <th key={i} style={{ textAlign: 'center', paddingBottom: '0.5rem', color: 'var(--text-muted)', fontWeight: 400, width: 44 }}>R{i + 1}</th>
            ))}
            <th style={{ textAlign: 'center', paddingBottom: '0.5rem', color: 'var(--accent)', fontWeight: 700, fontFamily: 'var(--font-display)', width: 52 }}>Total</th>
          </tr>
        </thead>
        <tbody>
          {totals.map(({ player, roundScores, total }, i) => (
            <tr key={player.id} style={{ borderTop: '1px solid var(--border)' }}>
              <td style={{ padding: '0.5rem 0', color: player.id === myId ? 'var(--accent)' : 'var(--text)' }}>
                {i === 0 && '🥇 '}{player.name}
              </td>
              {roundScores.map((s, j) => (
                <td key={j} style={{ textAlign: 'center', padding: '0.5rem 0', color: 'var(--text-muted)' }}>{s}</td>
              ))}
              {Array.from({ length: rounds - roundScores.length }, (_, j) => (
                <td key={`empty-${j}`} style={{ textAlign: 'center' }}>—</td>
              ))}
              <td style={{ textAlign: 'center', fontFamily: 'var(--font-display)', fontWeight: 700, color: total >= 80 ? 'var(--danger)' : 'var(--text)' }}>{total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
