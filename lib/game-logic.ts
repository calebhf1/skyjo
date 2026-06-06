import { Card, CardValue, Player } from './types';

// Skyjo Action deck composition
// -2: 5 cards, -1: 10, 0: 15, 1-12: 10 each
export function buildDeck(): CardValue[] {
  const deck: CardValue[] = [];
  const counts: [CardValue, number][] = [
    [-2, 5], [-1, 10], [0, 15],
    [1, 10], [2, 10], [3, 10], [4, 10], [5, 10],
    [6, 10], [7, 10], [8, 10], [9, 10], [10, 10],
    [11, 10], [12, 10],
  ];
  for (const [val, count] of counts) {
    for (let i = 0; i < count; i++) deck.push(val);
  }
  return shuffle(deck);
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function dealGrid(deck: CardValue[]): { grid: Card[][]; remaining: CardValue[] } {
  const cards = deck.slice(0, 12);
  const remaining = deck.slice(12);
  const grid: Card[][] = [];
  for (let r = 0; r < 3; r++) {
    grid.push(cards.slice(r * 4, r * 4 + 4).map(value => ({ value, face_up: false })));
  }
  return { grid, remaining };
}

// Skyjo Action: action cards are -2, -1, 0
export function isActionCard(value: CardValue): boolean {
  return value === -2 || value === -1 || value === 0;
}

// Action effects when placed
// -2: flip any opponent's card face down
// -1: swap one of your cards with an opponent's (both face up after)
//  0: look at any face-down card privately
// For network play we encode these as follow-up actions needed
export function getActionEffect(value: CardValue): string | null {
  if (value === -2) return 'flip_opponent_down';
  if (value === -1) return 'swap_with_opponent';
  if (value === 0) return 'peek';
  return null;
}

// Check if a column is complete (all 3 face-up cards same value) → remove it
export function checkAndRemoveColumns(grid: Card[][]): { grid: Card[][]; removed: number } {
  let removed = 0;
  const newGrid = grid.map(row => [...row]);
  for (let col = 0; col < 4; col++) {
    const colCards = newGrid.map(row => row[col]);
    if (colCards.every(c => c.face_up) && colCards.every(c => c.value === colCards[0].value)) {
      // Remove column by setting value to a sentinel - we'll filter after
      newGrid.forEach(row => { row[col] = { value: -99 as CardValue, face_up: true }; });
      removed++;
    }
  }
  if (removed === 0) return { grid, removed: 0 };
  // Filter out sentinel columns
  const filtered: Card[][] = newGrid.map(row => row.filter(c => c.value !== -99));
  return { grid: filtered, removed };
}

export function gridScore(grid: Card[][]): number {
  return grid.flat().reduce((sum, c) => sum + (c.face_up ? c.value : 0), 0);
}

export function totalFaceUpScore(grid: Card[][]): number {
  return grid.flat().reduce((sum, c) => sum + (c.face_up ? c.value : 0), 0);
}

export function allFaceUp(grid: Card[][]): boolean {
  return grid.flat().every(c => c.face_up);
}

export function finalScore(grid: Card[][]): number {
  // Flip all cards and sum
  return grid.flat().reduce((sum, c) => sum + c.value, 0);
}

// Flip the 2 lowest face-down cards at the start (Skyjo initial flip)
export function initialFlip(grid: Card[][], count = 2): Card[][] {
  const flat = grid.flat();
  // pick first `count` face-down cards
  let flipped = 0;
  return grid.map(row => row.map(card => {
    if (!card.face_up && flipped < count) {
      flipped++;
      return { ...card, face_up: true };
    }
    return card;
  }));
}
