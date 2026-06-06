import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase-server';
import { buildDeck, dealGrid } from '@/lib/game-logic';

export async function POST(req: NextRequest) {
  const { gameId, playerId } = await req.json();
  const db = createServerClient();

  const { data: game } = await db.from('games').select('*').eq('id', gameId).single();
  if (!game || game.status !== 'lobby') {
    return NextResponse.json({ error: 'Cannot start game' }, { status: 400 });
  }

  const { data: players } = await db
    .from('players')
    .select('*')
    .eq('game_id', gameId)
    .order('seat');

  if (!players || players.length < 2) {
    return NextResponse.json({ error: 'Need at least 2 players' }, { status: 400 });
  }

  // Only seat 0 (host) can start
  const host = players.find((p: { seat: number }) => p.seat === 0);
  if (host?.id !== playerId) {
    return NextResponse.json({ error: 'Only the host can start' }, { status: 403 });
  }

  let deck = buildDeck();

  // Deal grids to each player
  for (const player of players) {
    const { grid, remaining } = dealGrid(deck);
    deck = remaining;
    await db.from('players').update({ grid }).eq('id', player.id);
  }

  // Flip first card of discard
  const [firstDiscard, ...restDeck] = deck;

  await db.from('games').update({
    status: 'playing',
    deck: restDeck,
    discard_pile: [firstDiscard],
    current_player_index: 0,
    updated_at: new Date().toISOString(),
  }).eq('id', gameId);

  return NextResponse.json({ ok: true });
}
