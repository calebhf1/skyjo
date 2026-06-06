import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase-server';
import { checkAndRemoveColumns, allFaceUp, finalScore, isActionCard, getActionEffect, shuffle } from '@/lib/game-logic';
import { notifyTurn } from '@/lib/push';
import { Card, CardValue, Player, Game } from '@/lib/types';

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { gameId, playerId, action, payload } = body;
  // action types: 'draw_from_deck' | 'draw_from_discard' | 'place_card' | 'discard_drawn' | 'flip_card'
  //               | 'action_flip_opponent_down' | 'action_swap' | 'action_peek'

  const db = createServerClient();

  const { data: game } = await db.from('games').select('*').eq('id', gameId).single() as { data: Game | null };
  if (!game || game.status !== 'playing') {
    return NextResponse.json({ error: 'Game not active' }, { status: 400 });
  }

  const { data: players } = await db
    .from('players').select('*').eq('game_id', gameId).order('seat') as { data: Player[] | null };
  if (!players) return NextResponse.json({ error: 'Players not found' }, { status: 500 });

  const currentPlayer = players[game.current_player_index];
  if (currentPlayer.id !== playerId) {
    return NextResponse.json({ error: 'Not your turn' }, { status: 403 });
  }

  let deck = [...game.deck];
  let discardPile = [...game.discard_pile];
  let drawnCard = game.drawn_card;
  let playerGrid: Card[][] = JSON.parse(JSON.stringify(currentPlayer.grid));
  let nextPlayerIndex = game.current_player_index;
  let endingPlayerId = game.ending_player_id;
  let scores = { ...game.scores };
  let newStatus: Game['status'] = 'playing';
  let actionEffect: string | null = null;
  let pendingAction: string | null = null;

  if (action === 'draw_from_deck') {
    if (drawnCard !== null) return NextResponse.json({ error: 'Already drew' }, { status: 400 });
    if (deck.length === 0) {
      // Reshuffle discard except top
      const [top, ...rest] = discardPile;
      deck = shuffle(rest);
      discardPile = [top];
    }
    drawnCard = deck.shift()!;
    await db.from('games').update({ deck, drawn_card: drawnCard, updated_at: new Date().toISOString() }).eq('id', gameId);
    return NextResponse.json({ ok: true, drawnCard });
  }

  if (action === 'draw_from_discard') {
    if (drawnCard !== null) return NextResponse.json({ error: 'Already drew' }, { status: 400 });
    if (discardPile.length === 0) return NextResponse.json({ error: 'Discard empty' }, { status: 400 });
    drawnCard = discardPile.shift()!;
    await db.from('games').update({ discard_pile: discardPile, drawn_card: drawnCard, updated_at: new Date().toISOString() }).eq('id', gameId);
    return NextResponse.json({ ok: true, drawnCard });
  }

  if (action === 'place_card') {
    // Place drawn card at grid position, take that card to discard
    if (drawnCard === null) return NextResponse.json({ error: 'No card drawn' }, { status: 400 });
    const { row, col } = payload;
    const replaced = playerGrid[row][col].value;
    discardPile.unshift(replaced);
    playerGrid[row][col] = { value: drawnCard as CardValue, face_up: true };
    actionEffect = isActionCard(drawnCard as CardValue) ? getActionEffect(drawnCard as CardValue) : null;

    // Check column completion
    const { grid: trimmedGrid } = checkAndRemoveColumns(playerGrid);
    playerGrid = trimmedGrid;

    await db.from('players').update({ grid: playerGrid }).eq('id', currentPlayer.id);

    // If action card placed, need follow-up before advancing turn
    if (actionEffect) {
      await db.from('games').update({
        discard_pile: discardPile,
        drawn_card: null,
        pending_action: actionEffect,
        updated_at: new Date().toISOString(),
      }).eq('id', gameId);
      return NextResponse.json({ ok: true, actionEffect });
    }

    drawnCard = null;
    // Fall through to advance turn
  } else if (action === 'discard_drawn') {
    // Discard the drawn card, then flip one of your own face-down cards
    if (drawnCard === null) return NextResponse.json({ error: 'No card drawn' }, { status: 400 });
    discardPile.unshift(drawnCard as CardValue);
    drawnCard = null;
    // Player must then flip one of their face-down cards (handled by flip_card action)
    await db.from('games').update({ discard_pile: discardPile, drawn_card: null, updated_at: new Date().toISOString() }).eq('id', gameId);
    return NextResponse.json({ ok: true, mustFlip: true });
  } else if (action === 'flip_card') {
    // Flip one of this player's face-down cards (after discarding drawn card)
    const { row, col } = payload;
    if (playerGrid[row][col].face_up) return NextResponse.json({ error: 'Already face up' }, { status: 400 });
    playerGrid[row][col].face_up = true;
    const { grid: trimmedGrid } = checkAndRemoveColumns(playerGrid);
    playerGrid = trimmedGrid;
    await db.from('players').update({ grid: playerGrid }).eq('id', currentPlayer.id);
    drawnCard = null;
    // Fall through to advance turn
  } else if (action === 'action_flip_opponent_down') {
    // -2 action: flip one of an opponent's face-up cards face down
    const { targetPlayerId, row, col } = payload;
    const target = players.find(p => p.id === targetPlayerId);
    if (!target || targetPlayerId === playerId) return NextResponse.json({ error: 'Invalid target' }, { status: 400 });
    const targetGrid: Card[][] = JSON.parse(JSON.stringify(target.grid));
    if (!targetGrid[row][col].face_up) return NextResponse.json({ error: 'Card already face down' }, { status: 400 });
    targetGrid[row][col].face_up = false;
    await db.from('players').update({ grid: targetGrid }).eq('id', targetPlayerId);
    // Fall through to advance turn
  } else if (action === 'action_swap') {
    // -1 action: swap one of your cards with an opponent's card, both face up
    const { myRow, myCol, targetPlayerId, targetRow, targetCol } = payload;
    const target = players.find(p => p.id === targetPlayerId);
    if (!target) return NextResponse.json({ error: 'Invalid target' }, { status: 400 });
    const targetGrid: Card[][] = JSON.parse(JSON.stringify(target.grid));
    const myCard = { ...playerGrid[myRow][myCol], face_up: true };
    const theirCard = { ...targetGrid[targetRow][targetCol], face_up: true };
    playerGrid[myRow][myCol] = theirCard;
    targetGrid[targetRow][targetCol] = myCard;
    const { grid: myTrimmed } = checkAndRemoveColumns(playerGrid);
    const { grid: theirTrimmed } = checkAndRemoveColumns(targetGrid);
    await db.from('players').update({ grid: myTrimmed }).eq('id', currentPlayer.id);
    await db.from('players').update({ grid: theirTrimmed }).eq('id', targetPlayerId);
    playerGrid = myTrimmed;
    // Fall through to advance turn
  } else if (action === 'action_peek') {
    // 0 card: peek is client-side only (reveal privately). Just advance turn.
  }

  // Check if current player triggered end condition
  if (!endingPlayerId && allFaceUp(playerGrid)) {
    endingPlayerId = currentPlayer.id;
  }

  // Advance to next player
  nextPlayerIndex = (game.current_player_index + 1) % players.length;

  // Check if round is over (we've gone around and endingPlayerId has had last turn)
  const isRoundOver = endingPlayerId && players[nextPlayerIndex].id === endingPlayerId && nextPlayerIndex === players.findIndex(p => p.id === endingPlayerId);

  if (isRoundOver || (endingPlayerId && nextPlayerIndex === players.findIndex(p => p.id === endingPlayerId))) {
    // Score the round
    const roundScores: Record<string, number> = {};
    for (const p of players) {
      const s = finalScore(p.id === currentPlayer.id ? playerGrid : p.grid);
      roundScores[p.id] = s;
    }
    // If the player who triggered end doesn't have the lowest score, double their score
    const triggerScore = roundScores[endingPlayerId!];
    const othersMin = Math.min(...players.filter(p => p.id !== endingPlayerId).map(p => roundScores[p.id]));
    if (triggerScore >= othersMin) {
      roundScores[endingPlayerId!] = triggerScore * 2;
    }

    // Accumulate scores
    const newScores: Record<string, number[]> = {};
    for (const p of players) {
      newScores[p.id] = [...(scores[p.id] ?? []), roundScores[p.id]];
    }

    // Check if anyone hits 100+ → game over
    const totals = Object.entries(newScores).map(([id, arr]) => ({ id, total: arr.reduce((a, b) => a + b, 0) }));
    const gameOver = totals.some(t => t.total >= 100);

    await db.from('games').update({
      scores: newScores,
      status: gameOver ? 'finished' : 'playing',
      ending_player_id: null,
      discard_pile: discardPile,
      drawn_card: null,
      pending_action: null,
      updated_at: new Date().toISOString(),
    }).eq('id', gameId);

    return NextResponse.json({ ok: true, roundOver: true, roundScores, gameOver });
  }

  // Notify next player
  const nextPlayer = players[nextPlayerIndex];
  notifyTurn(nextPlayer, `Game ${gameId}`).catch(() => {});

  await db.from('games').update({
    current_player_index: nextPlayerIndex,
    discard_pile: discardPile,
    deck,
    drawn_card: null,
    ending_player_id: endingPlayerId,
    pending_action: null,
    updated_at: new Date().toISOString(),
  }).eq('id', gameId);

  return NextResponse.json({ ok: true });
}
