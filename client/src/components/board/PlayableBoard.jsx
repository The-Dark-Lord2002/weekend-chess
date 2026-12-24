// PlayableBoard — wraps react-chessboard with legal-move highlighting,
// click-to-move + drag & drop, last-move highlight, promotion dialog and
// board flipping. Moves are validated locally for UX and authoritatively by
// the server; the server's snapshot always wins on conflict.

import { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';

const LIGHT = { backgroundColor: '#e8ecf7' };
const DARK = { backgroundColor: '#8a79c9' };
const HIGHLIGHT = { boxShadow: 'inset 0 0 0 3px rgba(255,235,59,0.9)', borderRadius: '4px' };

export default function PlayableBoard({
  fen,
  orientation = 'white',
  myTurn,
  onMove,        // ({from,to,promotion}) => Promise<boolean>
  lastMove,      // {from,to}
  interactive = true,
  boardWidth,
}) {
  const [game] = useState(() => new Chess());
  const [selected, setSelected] = useState(null);
  const [options, setOptions] = useState({});
  const [promotion, setPromotion] = useState(null); // {from,to}
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // resync local engine with authoritative fen
    try { game.load(fen); } catch { /* keep last valid */ }
    setSelected(null);
    setOptions({});
  }, [fen]);

  const width = boardWidth || (typeof window !== 'undefined' && window.innerWidth < 640 ? window.innerWidth - 48 : Math.min(560, window.innerHeight - 320));
  const finalWidth = Math.max(280, width);

  const squareStyles = useMemo(() => {
    const s = {};
    if (lastMove) {
      s[lastMove.from] = { ...HIGHLIGHT, boxShadow: 'inset 0 0 0 3px rgba(245, 158, 11, 0.75)' };
      s[lastMove.to] = { ...HIGHLIGHT, boxShadow: 'inset 0 0 0 3px rgba(245, 158, 11, 0.9)' };
    }
    if (selected) s[selected] = { ...HIGHLIGHT, boxShadow: 'inset 0 0 0 4px rgba(127, 69, 245, 0.9)' };
    return s;
  }, [lastMove, selected]);

  function showLegal(from) {
    const moves = game.moves({ square: from, verbose: true });
    const opts = { [from]: { ...squareStyles[from], border: '3px solid rgba(127,69,245,0.7)', borderRadius: '4px' } };
    for (const m of moves) {
      opts[m.to] = {
        background: m.captured
          ? 'radial-gradient(circle, rgba(16,185,129,0.55) 24%, transparent 26%)'
          : 'radial-gradient(circle, rgba(16,185,129,0.4) 42%, transparent 44%)',
        borderRadius: '50%',
      };
    }
    setOptions(opts);
  }

  async function attemptMove(from, to) {
    // promotion check
    const piece = game.get(from);
    if (piece?.type === 'p') {
      const rank = to[1];
      if ((piece.color === 'w' && rank === '8') || (piece.color === 'b' && rank === '1')) {
        setPromotion({ from, to });
        return;
      }
    }
    setBusy(true);
    const ok = await onMove({ from, to });
    setBusy(false);
    if (!ok) { setSelected(null); setOptions({}); }
    return ok;
  }

  function onSquareClick(square) {
    if (!interactive || !myTurn || busy || promotion) return;
    const piece = game.get(square);
    if (selected && selected !== square) {
      const legal = game.moves({ square: selected, verbose: true }).some((m) => m.to === square);
      if (legal) { attemptMove(selected, square); return; }
    }
    if (piece && ((orientation === 'white' && piece.color === 'w') || (orientation === 'black' && piece.color === 'b'))) {
      setSelected(square);
      showLegal(square);
    } else {
      setSelected(null);
      setOptions({});
    }
  }

  async function onDrop(sourceSq, targetSq, piecePng) {
    if (!interactive || !myTurn || busy) return false;
    const legal = game.moves({ square: sourceSq, verbose: true }).some((m) => m.to === targetSq);
    if (!legal) return false;
    return attemptMove(sourceSq, targetSq);
  }

  return (
    <div className="relative select-none">
      <Chessboard
        id="game-board"
        position={fen}
        boardOrientation={orientation}
        boardWidth={finalWidth}
        onSquareClick={onSquareClick}
        onPieceDrop={onDrop}
        customSquareStyles={{ ...squareStyles, ...options }}
        customDarkSquareStyle={DARK}
        customLightSquareStyle={LIGHT}
        arePiecesDraggable={interactive && myTurn && !busy}
        animationDuration={180}
      />
      {promotion && (
        <div className="absolute inset-0 bg-navy-950/70 rounded-lg flex items-center justify-center z-10" role="dialog" aria-label="Choose promotion piece">
          <div className="card p-4 flex gap-2">
            {['q', 'r', 'b', 'n'].map((p) => (
              <button
                key={p}
                onClick={async () => {
                  const { from, to } = promotion;
                  setPromotion(null);
                  setBusy(true);
                  await onMove({ from, to, promotion: p });
                  setBusy(false);
                }}
                className="w-16 h-16 rounded-xl bg-navy-100 dark:bg-navy-800 hover:ring-2 ring-royal-500 flex items-center justify-center text-3xl font-bold"
                aria-label={`Promote to ${p}`}
              >
                {{ q: '♛', r: '♜', b: '♝', n: '♞' }[p]}
              </button>
            ))}
          </div>
        </div>
      )}
      {!myTurn && interactive && (
        <div className="absolute -bottom-7 left-0 text-xs font-semibold text-navy-400">
          Waiting for opponent's move…
        </div>
      )}
    </div>
  );
}
