export type CardValue = -2 | -1 | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export type ActionCardValue = -2 | -1 | 0;

export interface Card {
  value: CardValue;
  face_up: boolean;
}

export interface Player {
  id: string;
  game_id: string;
  name: string;
  seat: number;
  grid: Card[][]; // 3 rows × 4 cols
  push_subscription: PushSubscriptionJSON | null;
}

export interface Game {
  id: string;
  status: 'lobby' | 'playing' | 'finished';
  current_player_index: number;
  deck: CardValue[];
  discard_pile: CardValue[];
  drawn_card: CardValue | null;
  round: number;
  ending_player_id: string | null;
  scores: Record<string, number[]>; // playerId -> scores per round
  created_at: string;
  updated_at: string;
}

export interface GameWithPlayers extends Game {
  players: Player[];
}

export type TurnPhase = 'draw' | 'act';
// draw: player must take from deck or discard
// act: player has a card in hand, must place or discard it
