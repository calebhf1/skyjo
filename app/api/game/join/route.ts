import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase-server';
import { v4 as uuidv4 } from 'uuid';

export async function POST(req: NextRequest) {
  const { gameId, playerName } = await req.json();
  if (!gameId || !playerName?.trim()) {
    return NextResponse.json({ error: 'gameId and playerName required' }, { status: 400 });
  }

  const db = createServerClient();

  // Check game exists and is in lobby
  const { data: game, error: gameError } = await db
    .from('games')
    .select('id, status')
    .eq('id', gameId.toUpperCase())
    .single();

  if (gameError || !game) {
    return NextResponse.json({ error: 'Game not found' }, { status: 404 });
  }
  if (game.status !== 'lobby') {
    return NextResponse.json({ error: 'Game already started' }, { status: 400 });
  }

  // Count existing players
  const { count } = await db
    .from('players')
    .select('id', { count: 'exact' })
    .eq('game_id', gameId.toUpperCase());

  if ((count ?? 0) >= 6) {
    return NextResponse.json({ error: 'Game is full' }, { status: 400 });
  }

  const playerId = uuidv4();
  const { error: playerError } = await db.from('players').insert({
    id: playerId,
    game_id: gameId.toUpperCase(),
    name: playerName.trim(),
    seat: count ?? 1,
    grid: [],
    push_subscription: null,
  });

  if (playerError) {
    return NextResponse.json({ error: playerError.message }, { status: 500 });
  }

  return NextResponse.json({ gameId: gameId.toUpperCase(), playerId });
}
