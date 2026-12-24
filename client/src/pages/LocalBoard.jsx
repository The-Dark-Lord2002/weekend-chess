import { useState } from 'react';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';

const key = 'weekend-chess-league:local';
function resume() {
  const game = new Chess();
  try {
    for (const move of JSON.parse(localStorage.getItem(key) || '[]')) game.move(move);
  } catch { game.reset(); }
  return game;
}

export default function LocalBoard() {
  const [game] = useState(resume);
  const [fen, setFen] = useState(game.fen());
  const [selected, select] = useState(null);
  const [promotion, promote] = useState(null);
  function sync() {
    setFen(game.fen());
    select(null);
    promote(null);
    try { localStorage.setItem(key, JSON.stringify(game.history())); } catch { /* Storage is optional. */ }
  }
  function move(from, to, piece) {
    if (game.isGameOver()) return false;
    const valid = game.moves({ square: from, verbose: true }).find(m => m.to === to);
    if (!valid) return false;
    if (valid.promotion && !piece) {
      promote({ from, to });
      return false;
    }
    game.move({ from, to, promotion: piece });
    sync();
    return true;
  }
  function click(square) {
    if (promotion || game.isGameOver()) return;
    if (selected && move(selected, square)) return;
    select(square !== selected && game.get(square)?.color === game.turn() ? square : null);
  }
  const styles = {};
  if (selected) {
    styles[selected] = { backgroundColor: '#fbbf24' };
    for (const m of game.moves({ square: selected, verbose: true }))
      styles[m.to] = { backgroundImage: 'radial-gradient(circle, #10b981 22%, transparent 24%)' };
  }
  const white = game.turn() === 'w';
  const status = game.isCheckmate() ? (white ? 'Black' : 'White') + ' wins by checkmate'
    : game.isDraw() ? 'Draw' : (white ? 'White' : 'Black') + ' to move' + (game.inCheck() ? ' · Check' : '');
  return <div id="play" className="card p-3 shadow-2xl mx-auto w-full max-w-md">
    <p className="font-bold text-center pb-3" aria-live="polite">{status}</p>
    <Chessboard id="local" position={fen} onSquareClick={click}
      onPieceDrop={(from, to) => move(from, to)} autoPromoteToQueen
      arePiecesDraggable={!promotion && !game.isGameOver()}
      customSquareStyles={styles}
      customDarkSquareStyle={{ backgroundColor: '#5c1cc4' }}
      customLightSquareStyle={{ backgroundColor: '#e2e9f5' }} />
    <div className="flex flex-wrap justify-center gap-2 pt-3">
      {promotion ? ['Queen','Rook','Bishop','Knight'].map((name,i) =>
        <button key={name} className="btn-secondary" onClick={() => move(promotion.from,promotion.to,'qrbn'[i])}>{name}</button>)
        : <>
          <button className="btn-secondary" disabled={!game.history().length} onClick={() => { game.undo(); sync(); }}>Undo</button>
          <button className="btn-primary" onClick={() => {
            if (!game.history().length || game.isGameOver() || confirm('Start over and clear this game?')) { game.reset(); sync(); }
          }}>New game</button>
        </>}
    </div>
  </div>;
}
