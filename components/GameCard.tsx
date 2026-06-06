'use client';
import { Card, CardValue } from '@/lib/types';

function getCardClass(value: CardValue): string {
  if (value < 0) return 'card-neg';
  if (value === 0) return 'card-zero';
  if (value <= 4) return 'card-low';
  if (value <= 8) return 'card-mid';
  return 'card-high';
}

function getCardEmoji(value: CardValue): string {
  if (value === -2) return '⬇⬇';
  if (value === -1) return '↔';
  if (value === 0) return '👁';
  return '';
}

interface GameCardProps {
  card: Card;
  size?: 'sm' | 'md' | 'lg';
  selectable?: boolean;
  selected?: boolean;
  onClick?: () => void;
  dimmed?: boolean;
}

const sizes = {
  sm: { width: 36, fontSize: '0.75rem', emojiSize: '0.6rem' },
  md: { width: 52, fontSize: '1rem', emojiSize: '0.7rem' },
  lg: { width: 72, fontSize: '1.4rem', emojiSize: '0.85rem' },
};

export function GameCard({ card, size = 'md', selectable = false, selected = false, onClick, dimmed = false }: GameCardProps) {
  const s = sizes[size];
  return (
    <div
      className={`game-card ${card.face_up ? getCardClass(card.value) : 'face-down'}`}
      onClick={selectable || onClick ? onClick : undefined}
      style={{
        width: s.width,
        fontSize: s.fontSize,
        opacity: dimmed ? 0.4 : 1,
        outline: selected ? '2px solid var(--accent)' : 'none',
        outlineOffset: 2,
        cursor: (selectable || onClick) ? 'pointer' : 'default',
        boxShadow: selected ? '0 0 12px rgba(232,200,74,0.5)' : undefined,
      }}
    >
      {card.face_up && (
        <div style={{ textAlign: 'center' }}>
          <div>{card.value}</div>
          {getCardEmoji(card.value) && (
            <div style={{ fontSize: s.emojiSize, marginTop: 2 }}>{getCardEmoji(card.value)}</div>
          )}
        </div>
      )}
    </div>
  );
}

interface DrawPileProps {
  count: number;
  onClick?: () => void;
  disabled?: boolean;
  highlighted?: boolean;
}

export function DrawPile({ count, onClick, disabled, highlighted }: DrawPileProps) {
  return (
    <div
      onClick={disabled ? undefined : onClick}
      style={{
        width: 60,
        aspectRatio: '2/3',
        borderRadius: 8,
        background: 'linear-gradient(135deg, #1e2433, #2a3245)',
        border: `2px solid ${highlighted ? 'var(--accent)' : 'var(--border)'}`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        cursor: disabled ? 'default' : 'pointer',
        transition: 'all 0.15s',
        boxShadow: highlighted ? '0 0 12px rgba(232,200,74,0.4)' : undefined,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <div style={{ fontSize: '1.5rem', opacity: 0.3 }}>🂠</div>
      <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: 4 }}>{count}</div>
    </div>
  );
}

interface DiscardPileProps {
  topCard: CardValue | null;
  onClick?: () => void;
  disabled?: boolean;
  highlighted?: boolean;
}

export function DiscardPile({ topCard, onClick, disabled, highlighted }: DiscardPileProps) {
  const card: Card = { value: topCard ?? 0, face_up: topCard !== null };
  return (
    <div
      onClick={disabled ? undefined : onClick}
      style={{
        width: 60,
        aspectRatio: '2/3',
        cursor: disabled ? 'default' : 'pointer',
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <div style={{ outline: highlighted ? '2px solid var(--accent)' : undefined, borderRadius: 8, outlineOffset: 2, boxShadow: highlighted ? '0 0 12px rgba(232,200,74,0.4)' : undefined }}>
        <GameCard card={card} size="md" />
      </div>
    </div>
  );
}
