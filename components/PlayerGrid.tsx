'use client';
import { Card } from '@/lib/types';
import { GameCard } from './GameCard';

interface PlayerGridProps {
  grid: Card[][];
  playerName: string;
  isMe: boolean;
  isCurrentTurn: boolean;
  onCardClick?: (row: number, col: number) => void;
  selectableCards?: boolean;
  highlightFaceDown?: boolean;
  highlightFaceUp?: boolean;
  compact?: boolean;
}

export function PlayerGrid({
  grid,
  playerName,
  isMe,
  isCurrentTurn,
  onCardClick,
  selectableCards = false,
  highlightFaceDown = false,
  highlightFaceUp = false,
  compact = false,
}: PlayerGridProps) {
  const score = grid.flat().filter(c => c.face_up).reduce((s, c) => s + c.value, 0);
  const cardSize = compact ? 'sm' : (isMe ? 'md' : 'sm');

  return (
    <div style={{
      background: 'var(--surface)',
      border: `1px solid ${isCurrentTurn ? 'var(--accent)' : 'var(--border)'}`,
      borderRadius: 12,
      padding: compact ? '0.6rem' : '1rem',
      boxShadow: isCurrentTurn ? '0 0 20px rgba(232,200,74,0.15)' : undefined,
      transition: 'all 0.2s',
      minWidth: compact ? 120 : undefined,
    }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          {isCurrentTurn && <span style={{ fontSize: '0.7rem' }}>▶</span>}
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 600, fontSize: compact ? '0.75rem' : '0.9rem', color: isMe ? 'var(--accent)' : 'var(--text)' }}>
            {playerName}{isMe ? ' (you)' : ''}
          </span>
        </div>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: '0.8rem', color: 'var(--text-muted)' }}>{score}</span>
      </div>

      {/* Grid */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        {grid.map((row, r) => (
          <div key={r} style={{ display: 'flex', gap: 4 }}>
            {row.map((card, c) => {
              const isSelectable = selectableCards && (
                (highlightFaceDown && !card.face_up) ||
                (highlightFaceUp && card.face_up)
              );
              return (
                <GameCard
                  key={c}
                  card={card}
                  size={cardSize}
                  selectable={isSelectable}
                  onClick={isSelectable || (selectableCards && onCardClick) ? () => onCardClick?.(r, c) : undefined}
                  dimmed={selectableCards && !isSelectable}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
