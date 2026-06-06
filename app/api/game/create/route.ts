import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase-server';
import { buildDeck } from '@/lib/game-logic';
import { v4 as uuidv4 } from 'uuid';

function generateGameCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 5 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

export async function POST(req: NextRequest) {
  const { hostName } = await req.json();
  if (!hostName?.trim()) {
    return NextResponse.json({ error: 'Name required' }, { status: 400 });
  }

  const db = createServerClient();
  const gameId = generateGameCode();
  const playerId = uuidv4();
  const deck = buildDeck();

  const { error: gameError } = await db.from('games').insert({
    id: gameId,
    status: 'lobby',
    current_player_index: 0,
    deck,
    discard_pile: [],
    drawn_card: null,
    round: 1,
    ending_player_id: null,
    scores: {},
  });

  if (gameError) {
    return NextResponse.json({ error: gameError.message }, { status: 500 });
  }

  const { error: playerError } = await db.from('players').insert({
    id: playerId,
    game_id: gameId,
    name: hostName.trim(),
    seat: 0,
    grid: [],
    push_subscription: null,
  });

  if (playerError) {
    return NextResponse.json({ error: playerError.message }, { status: 500 });
  }

  return NextResponse.json({ gameId, playerId });
}
