'use client';
import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { Game, Player, CardValue, Card } from '@/lib/types';
import { GameCard, DrawPile, DiscardPile } from '@/components/GameCard';
import { PlayerGrid } from '@/components/PlayerGrid';
import { Scoreboard } from '@/components/Scoreboard';
import { finalScore } from '@/lib/game-logic';

type ActionPhase =
  | 'draw'          // must pick from deck or discard
  | 'act'           // has card in hand — place or discard
  | 'flip'          // discarded drawn card — now flip one of own
  | 'action_flip_opponent_down'   // -2 effect
  | 'action_swap_select_mine'     // -1 first: pick own card
  | 'action_swap_select_theirs'   // -1 second: pick opponent's card
  | 'waiting';      // not your turn

export default function GamePage() {
  const { gameId } = useParams<{ gameId: string }>();
  const router = useRouter();

  const [game, setGame] = useState<Game | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [myId, setMyId] = useState<string | null>(null);
  const [phase, setPhase] = useState<ActionPhase>('waiting');
  const [heldCard, setHeldCard] = useState<CardValue | null>(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [showScores, setShowScores] = useState(false);
  const [roundResult, setRoundResult] = useState<null | { roundScores: Record<string, number>; gameOver: boolean }>(null);
  // For swap action
  const [swapMine, setSwapMine] = useState<{ row: number; col: number } | null>(null);

  useEffect(() => {
    const id = sessionStorage.getItem(`player_${gameId}`);
    setMyId(id);
  }, [gameId]);

  const fetchAll = useCallback(async () => {
    const [{ data: g }, { data: ps }] = await Promise.all([
      supabase.from('games').select('*').eq('id', gameId).single(),
      supabase.from('players').select('*').eq('game_id', gameId).order('seat'),
    ]);
    if (g) setGame(g as Game);
    if (ps) setPlayers(ps as Player[]);
    if (g?.status === 'finished') {
      router.push(`/game/${gameId}/results`);
    }
  }, [gameId, router]);

  useEffect(() => {
    fetchAll();
    const ch = supabase.channel(`game-${gameId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'games', filter: `id=eq.${gameId}` }, fetchAll)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'players', filter: `game_id=eq.${gameId}` }, fetchAll)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [gameId, fetchAll]);

  // Derive phase from game state
  useEffect(() => {
    if (!game || !myId || players.length === 0) return;
    const currentPlayer = players[game.current_player_index];
    if (currentPlayer?.id !== myId) {
      setPhase('waiting');
      setStatusMsg(`Waiting for ${currentPlayer?.name}…`);
      return;
    }
    if (game.drawn_card !== null) {
      setHeldCard(game.drawn_card as CardValue);
      setPhase('act');
      setStatusMsg('Place the card on your grid, or discard it and flip one of yours.');
    } else {
      setHeldCard(null);
      setPhase('draw');
      setStatusMsg('Draw from the deck or take the top discard.');
    }
  }, [game, myId, players]);

  async function doAction(action: string, payload: Record<string, unknown> = {}) {
    const res = await fetch('/api/game/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gameId, playerId: myId, action, payload }),
    });
    const data = await res.json();
    if (data.roundOver) {
      setRoundResult({ roundScores: data.roundScores, gameOver: data.gameOver });
    }
    if (data.actionEffect) {
      setPhase(data.actionEffect as ActionPhase);
      if (data.actionEffect === 'flip_opponent_down') setStatusMsg('Action: Flip one of an opponent\'s face-up cards face-down.');
      if (data.actionEffect === 'swap_with_opponent') { setPhase('action_swap_select_mine'); setStatusMsg('Action: Select one of YOUR cards to swap.'); }
      if (data.actionEffect === 'peek') setStatusMsg('(Your peek card is now revealed to you.) Turn ending…');
    }
    if (data.mustFlip) {
      setPhase('flip');
      setStatusMsg('Now flip one of your face-down cards.');
    }
    await fetchAll();
  }

  const myPlayer = players.find(p => p.id === myId);
  const currentPlayer = players[game?.current_player_index ?? 0];
  const isMyTurn = currentPlayer?.id === myId;
  const discardTop = game?.discard_pile?.[0] ?? null;

  if (!game || !myPlayer) {
    return (
      <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ color: 'var(--text-muted)' }}>Loading game…</div>
      </main>
    );
  }

  return (
    <main style={{ minHeight: '100vh', padding: '1rem', maxWidth: 900, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.2rem' }}>
          <span style={{ color: 'var(--accent)' }}>SKYJO</span>
          <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem', marginLeft: 8, letterSpacing: '0.1em' }}>ROUND {game.round} · {gameId}</span>
        </div>
        <button className="btn btn-secondary" style={{ padding: '0.4rem 0.9rem', fontSize: '0.8rem' }} onClick={() => setShowScores(v => !v)}>
          {showScores ? 'Board' : '📊 Scores'}
        </button>
      </div>

      {showScores && (
        <Scoreboard players={players} scores={game.scores} myId={myId!} />
      )}

      {/* Round result overlay */}
      {roundResult && (
        <div style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 50,
        }}>
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: '2rem', maxWidth: 380, width: '90%', textAlign: 'center' }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontWeight: 800, marginBottom: '1rem' }}>
              {roundResult.gameOver ? '🏆 Game Over!' : '🃏 Round Over!'}
            </div>
            {Object.entries(roundResult.roundScores)
              .sort((a, b) => a[1] - b[1])
              .map(([pid, score]) => {
                const p = players.find(pl => pl.id === pid);
                return (
                  <div key={pid} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.4rem 0', borderBottom: '1px solid var(--border)' }}>
                    <span style={{ color: pid === myId ? 'var(--accent)' : 'var(--text)' }}>{p?.name}</span>
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700 }}>{score}</span>
                  </div>
                );
              })}
            <button className="btn btn-primary" style={{ marginTop: '1.5rem', width: '100%' }} onClick={() => { setRoundResult(null); if (roundResult.gameOver) router.push(`/game/${gameId}/results`); }}>
              {roundResult.gameOver ? 'See Final Results' : 'Continue'}
            </button>
          </div>
        </div>
      )}

      {/* Status bar */}
      {!showScores && (
        <div style={{
          background: isMyTurn ? 'rgba(232,200,74,0.1)' : 'var(--surface)',
          border: `1px solid ${isMyTurn ? 'var(--accent)' : 'var(--border)'}`,
          borderRadius: 10,
          padding: '0.75rem 1rem',
          marginBottom: '1rem',
          fontSize: '0.9rem',
          fontFamily: 'var(--font-display)',
        }}>
          {isMyTurn ? `▶ Your turn — ${statusMsg}` : statusMsg}
        </div>
      )}

      {!showScores && (
        <>
          {/* Draw area */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', marginBottom: '1.5rem', justifyContent: 'center' }}>
            <div style={{ textAlign: 'center' }}>
              <DrawPile
                count={game.deck.length}
                onClick={() => doAction('draw_from_deck')}
                disabled={!isMyTurn || phase !== 'draw'}
                highlighted={isMyTurn && phase === 'draw'}
              />
              <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: 4 }}>Deck</div>
            </div>

            <div style={{ textAlign: 'center' }}>
              <DiscardPile
                topCard={discardTop}
                onClick={() => doAction('draw_from_discard')}
                disabled={!isMyTurn || phase !== 'draw' || discardTop === null}
                highlighted={isMyTurn && phase === 'draw'}
              />
              <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: 4 }}>Discard</div>
            </div>

            {/* Held card */}
            {heldCard !== null && (
              <div style={{ textAlign: 'center' }}>
                <div style={{ position: 'relative' }}>
                  <GameCard card={{ value: heldCard, face_up: true }} size="lg" />
                  {phase === 'act' && (
                    <button
                      className="btn btn-secondary"
                      style={{ position: 'absolute', bottom: -30, left: '50%', transform: 'translateX(-50%)', whiteSpace: 'nowrap', fontSize: '0.7rem', padding: '0.3rem 0.6rem' }}
                      onClick={() => doAction('discard_drawn')}
                    >
                      Discard
                    </button>
                  )}
                </div>
                <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: 32 }}>In hand</div>
              </div>
            )}
          </div>

          {/* Opponent grids */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', marginBottom: '1rem', justifyContent: 'center' }}>
            {players.filter(p => p.id !== myId).map(p => (
              <PlayerGrid
                key={p.id}
                grid={p.grid}
                playerName={p.name}
                isMe={false}
                isCurrentTurn={p.id === currentPlayer?.id}
                compact
                selectableCards={phase === 'action_flip_opponent_down' || phase === 'action_swap_select_theirs'}
                highlightFaceUp={phase === 'action_flip_opponent_down'}
                highlightFaceDown={false}
                onCardClick={(r, c) => {
                  if (phase === 'action_flip_opponent_down') {
                    doAction('action_flip_opponent_down', { targetPlayerId: p.id, row: r, col: c });
                    setPhase('waiting');
                  } else if (phase === 'action_swap_select_theirs' && swapMine) {
                    doAction('action_swap', { myRow: swapMine.row, myCol: swapMine.col, targetPlayerId: p.id, targetRow: r, targetCol: c });
                    setSwapMine(null);
                    setPhase('waiting');
                  }
                }}
              />
            ))}
          </div>

          {/* My grid */}
          {myPlayer && (
            <PlayerGrid
              grid={myPlayer.grid}
              playerName={myPlayer.name}
              isMe
              isCurrentTurn={isMyTurn}
              selectableCards={isMyTurn && (phase === 'act' || phase === 'flip' || phase === 'action_swap_select_mine')}
              highlightFaceDown={phase === 'flip' || phase === 'act'}
              highlightFaceUp={phase === 'act' || phase === 'action_swap_select_mine'}
              onCardClick={(r, c) => {
                if (phase === 'act') doAction('place_card', { row: r, col: c });
                else if (phase === 'flip') doAction('flip_card', { row: r, col: c });
                else if (phase === 'action_swap_select_mine') {
                  setSwapMine({ row: r, col: c });
                  setPhase('action_swap_select_theirs');
                  setStatusMsg('Now select an opponent\'s card to swap with.');
                }
              }}
            />
          )}
        </>
      )}
    </main>
  );
}
