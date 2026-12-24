import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api, { apiError } from '../services/api';
import { useSocket } from '../context/SocketContext.jsx';
import { SOCKETS } from '../services/socket';
import PlayableBoard from '../components/board/PlayableBoard.jsx';
import { Avatar, LoadingCard } from '../components/ui/index.jsx';
import { useTicker } from '../hooks/useCountdown.js';
import clsx from 'clsx';
import { Chess } from 'chess.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  Flag, Handshake, X, MessageSquare, Download, FlipVertical, RotateCcw,
  Play, Pause, ChevronLeft, ChevronRight, Clock, Copy, CalendarClock, Eye,
} from 'lucide-react';

const RESULT_LABELS = {
  CHECKMATE: 'Checkmate', STALEMATE: 'Stalemate', RESIGNATION: 'Resignation',
  AGREED_DRAW: 'Draw agreed', TIMEOUT: 'Time out', THREEFOLD: 'Threefold repetition',
  FIFTY_MOVE: 'Fifty-move rule', INSUFFICIENT_MATERIAL: 'Insufficient material',
  ABANDONMENT: 'Abandoned', ADMIN_FORFEIT: 'Forfeit (admin)',
};

export default function GamePage() {
  const { matchId } = useParams();
  const { socket, connected } = useSocket();
  const [detail, setDetail] = useState(null);
  const [error, setError] = useState('');
  const [state, setState] = useState(null); // authoritative snapshot
  const [clocks, setClocks] = useState({ whiteMs: 0, blackMs: 0, running: false });
  const [over, setOver] = useState(null); // {result,endReason,winnerId}
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [drawOffered, setDrawOffered] = useState(null); // {byUserId}
  const [flip, setFlip] = useState(false);
  const [replayIndex, setReplayIndex] = useState(null); // replay mode when number
  const [notice, setNotice] = useState('');
  const moveAckRef = useRef(true);

  const me = detail && (detail.white.id === detail.viewerId || detail.black.id === detail.viewerId);
  const viewerId = detail?.viewerId;

  // Load match detail once
  useEffect(() => {
    api.get(`/matches/${matchId}`).then(({ data }) => {
      data.viewerId = data.viewerIsPlayer ? (undefined) : undefined;
      setDetail(data);
      setMessages(data.messages || []);
      if (data.snapshot) {
        setState(data.snapshot);
        setClocks({ whiteMs: data.snapshot.clocks.whiteMs, blackMs: data.snapshot.clocks.blackMs, running: data.snapshot.clocks.running });
      }
    }).catch((e) => setError(apiError(e)));
  }, [matchId]);

  const { user } = useAuth();
  useEffect(() => { if (user && detail) detail.viewerId = user.id; }, [user, detail]);

  // Socket wiring
  useEffect(() => {
    if (!socket || !matchId) return;
    socket.emit(SOCKETS.MATCH_JOIN, { matchId });

    const onState = (s) => {
      setState(s);
      setOver(s.result ? { result: s.result, endReason: s.endReason, winnerId: s.whiteId && (s.result === 'WHITE_WIN' ? s.whiteId : s.result === 'BLACK_WIN' ? s.blackId : null) } : null);
      setClocks({ whiteMs: s.clocks.whiteMs, blackMs: s.clocks.blackMs, running: s.clocks.running });
      setDrawOffered(null);
    };
    const onMove = (m) => {
      setState((prev) => prev ? { ...prev, fen: m.fen, ply: m.ply, turn: m.fen.split(' ')[1], lastMove: m, moves: [...(prev.moves || []), { ply: m.ply, san: m.san }] } : prev);
      setClocks({ whiteMs: m.clocks.whiteMs, blackMs: m.clocks.blackMs, running: true });
      setReplayIndex(null);
    };
    const onGameOver = (o) => {
      setOver(o);
      setClocks((c) => ({ ...c, running: false }));
      setTimeout(() => api.get(`/matches/${matchId}`).then(({ data }) => setDetail(data)).catch(() => {}), 600);
    };
    const onDraw = (d) => setDrawOffered(d);
    const onDrawResolved = () => setDrawOffered(null);
    const onChat = (msg) => setMessages((prev) => [...prev, msg]);
    const onClock = (c) => setClocks(c);
    const onRejected = (r) => setNotice(r.message || 'Move rejected');
    const onOppStatus = () => {};

    socket.on(SOCKETS.MATCH_STATE, onState);
    socket.on(SOCKETS.MOVE_MADE, onMove);
    socket.on(SOCKETS.GAME_OVER, onGameOver);
    socket.on(SOCKETS.DRAW_OFFERED, onDraw);
    socket.on(SOCKETS.DRAW_RESOLVED, onDrawResolved);
    socket.on(SOCKETS.CHAT_MESSAGE, onChat);
    socket.on(SOCKETS.CLOCK, onClock);
    socket.on(SOCKETS.MOVE_REJECTED, onRejected);
    socket.on(SOCKETS.OPPONENT_STATUS, onOppStatus);
    return () => {
      socket.off(SOCKETS.MATCH_STATE, onState);
      socket.off(SOCKETS.MOVE_MADE, onMove);
      socket.off(SOCKETS.GAME_OVER, onGameOver);
      socket.off(SOCKETS.DRAW_OFFERED, onDraw);
      socket.off(SOCKETS.DRAW_RESOLVED, onDrawResolved);
      socket.off(SOCKETS.CHAT_MESSAGE, onChat);
      socket.off(SOCKETS.CLOCK, onClock);
      socket.off(SOCKETS.MOVE_REJECTED, onRejected);
      socket.off(SOCKETS.OPPONENT_STATUS, onOppStatus);
    };
  }, [socket, matchId, connected]);

  if (error) return <div className="max-w-4xl mx-auto px-4 py-16"><div className="card p-10 text-center"><p className="font-display font-bold text-lg">{error}</p></div></div>;
  if (!detail || !detail.white) return <div className="max-w-4xl mx-auto px-4 py-16"><LoadingCard label="Loading match…" /></div>;

  const match = detail.match;
  const myColor = user && (match.whiteId === user.id ? 'white' : match.blackId === user.id ? 'black' : null);
  const orientation = flip ? (myColor === 'white' ? 'black' : 'white') : (myColor || 'white');
  const isPlayer = Boolean(myColor);
  const live = match.status === 'IN_PROGRESS' && !over;
  const myTurn = live && isPlayer && state && ((state.turn === 'w' && myColor === 'white') || (state.turn === 'b' && myColor === 'black'));

  const fen = replayIndex !== null && state?.moves
    ? fenAtPly(state.moves, replayIndex)
    : (state?.fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  const lastMove = replayIndex !== null ? null : state?.lastMove;
  const movesList = state?.moves || [];

  return (
    <div className="max-w-6xl mx-auto px-3 sm:px-4 py-8 animate-fade-in">
      {/* header */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <Link to={`/league/${match.leagueId}`} className="text-sm font-bold text-royal-600 dark:text-royal-300 hover:underline">← {detail.league?.name}</Link>
        <span className="badge bg-navy-100 dark:bg-navy-800">Round {match.roundNumber}</span>
        <span className="badge bg-navy-100 dark:bg-navy-800">{match.timeControl === '0+0' ? 'Unlimited' : match.timeControl}</span>
        {match.status === 'SCHEDULED' && <span className="badge bg-royal-100 text-royal-700 dark:bg-royal-900/50 dark:text-royal-300"><Clock size={12} /> {new Date(match.scheduledAt).toLocaleString()}</span>}
        {live && <span className="badge bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 animate-pulse-dot">Live</span>}
        {!isPlayer && <span className="badge bg-navy-100 dark:bg-navy-800 flex items-center gap-1"><Eye size={12} /> Spectating</span>}
        {!connected && <span className="badge bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">Reconnecting…</span>}
      </div>

      <div className="grid lg:grid-cols-[auto,1fr] gap-6 justify-center">
        {/* Board column */}
        <div className="flex flex-col gap-3 mx-auto">
          <PlayerBar
            player={orientation === 'white' ? detail.black : detail.white}
            color={orientation === 'white' ? 'black' : 'white'}
            clockMs={orientation === 'white' ? clocks.blackMs : clocks.whiteMs}
            clockActive={live && clocks.running && state?.turn === (orientation === 'white' ? 'b' : 'w')}
            unlimited={match.timeControl === '0+0'}
          />
          <PlayableBoard
            fen={fen}
            orientation={orientation}
            myTurn={myTurn && replayIndex === null}
            onMove={async ({ from, to, promotion }) => {
              return new Promise((resolve) => {
                socket.timeout(5000).emit(SOCKETS.MATCH_MOVE, { matchId, from, to, promotion }, (err, resp) => {
                  if (err || !resp?.ok) { setNotice(resp?.error || 'Move rejected by server'); resolve(false); }
                  else resolve(true);
                });
              });
            }}
            lastMove={lastMove}
            interactive={live && isPlayer}
          />
          <PlayerBar
            player={orientation === 'white' ? detail.white : detail.black}
            color={orientation === 'white' ? 'white' : 'black'}
            clockMs={orientation === 'white' ? clocks.whiteMs : clocks.blackMs}
            clockActive={live && clocks.running && state?.turn === (orientation === 'white' ? 'w' : 'b')}
            unlimited={match.timeControl === '0+0'}
            isMe={true}
          />

          {/* controls */}
          <div className="flex flex-wrap gap-2 justify-center">
            {live && isPlayer && (
              <>
                <button onClick={() => { if (window.confirm('Resign this game?')) socket.emit(SOCKETS.MATCH_RESIGN, { matchId }); }}
                  className="btn-danger px-4 py-2 text-sm"><Flag size={15} /> Resign</button>
                <button onClick={() => socket.emit(SOCKETS.DRAW_OFFER, { matchId })} disabled={drawOffered}
                  className="btn-secondary px-4 py-2 text-sm"><Handshake size={15} /> Offer draw</button>
              </>
            )}
            {myColor && <button onClick={() => setFlip((f) => !f)} className="btn-secondary px-4 py-2 text-sm"><FlipVertical size={15} /> Flip</button>}
            {match.status === 'SCHEDULED' && isPlayer && new Date(match.scheduledAt) - new Date() < 15 * 60_000 && (
              <StartButton matchId={matchId} />
            )}
            {over || match.status === 'COMPLETED' ? (
              <>
                <button onClick={() => setReplayIndex(replayIndex === null ? movesList.length : null)} className="btn-secondary px-4 py-2 text-sm">
                  <RotateCcw size={15} /> {replayIndex === null ? 'Replay' : 'Exit replay'}
                </button>
                <a href={`${api.defaults.baseURL}/matches/${matchId}/pgn?token=${localStorage.getItem('wcl_token')}`}
                   onClick={async (e) => { e.preventDefault(); downloadPgn(matchId, match); }}
                   className="btn-secondary px-4 py-2 text-sm"><Download size={15} /> PGN</a>
              </>
            ) : null}
            {match.status === 'SCHEDULED' && isPlayer && <RescheduleButton match={match} onDone={(m) => setNotice(m)} />}
            <button onClick={() => setChatOpen((o) => !o)} className="btn-secondary px-4 py-2 text-sm lg:hidden"><MessageSquare size={15} /> Chat</button>
          </div>

          {/* game over banner */}
          {(over || match.status === 'COMPLETED') && (
            <div className="card p-4 text-center bg-gradient-to-r from-royal-50 to-navy-50 dark:from-royal-900/30 dark:to-navy-900/50 animate-fade-in">
              <p className="font-display font-bold text-lg">
                {resultText(match.result || over?.result, match, user?.id, over)}
              </p>
              <p className="text-xs text-navy-500 dark:text-navy-400 mt-0.5">
                {RESULT_LABELS[match.endReason || over?.endReason] || ''}
              </p>
            </div>
          )}
          {notice && <p className="text-center text-xs font-semibold text-amber-600">{notice}</p>}

          {/* draw offer modal */}
          {drawOffered && isPlayer && drawOffered.toUserId === user?.id && !over && (
            <div className="card p-4 flex items-center gap-3 animate-fade-in border-royal-300">
              <Handshake size={18} className="text-royal-500" />
              <p className="text-sm font-semibold flex-1">Your opponent offers a draw.</p>
              <button onClick={() => { socket.emit(SOCKETS.DRAW_ACCEPT, { matchId }); setDrawOffered(null); }} className="btn-primary px-3 py-1.5 text-xs">Accept</button>
              <button onClick={() => { socket.emit(SOCKETS.DRAW_DECLINE, { matchId }); setDrawOffered(null); }} className="btn-secondary px-3 py-1.5 text-xs">Decline</button>
            </div>
          )}
        </div>

        {/* Side panel */}
        <div className="space-y-4 min-w-0">
          <div className={`card p-4 ${chatOpen ? '' : 'hidden lg:block'}`}>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-display font-bold text-sm flex items-center gap-1.5"><MessageSquare size={14} /> Match chat</h3>
              <span className="text-[11px] text-navy-400">Be kind · logged</span>
            </div>
            <Chat messages={messages} socket={socket} matchId={matchId} me={user} />
          </div>

          <div className="card p-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-display font-bold text-sm">Moves</h3>
              {replayIndex !== null && (
                <span className="flex items-center gap-1">
                  <button onClick={() => setReplayIndex((i) => Math.max(0, i - 1))} className="btn-secondary p-1.5" aria-label="Previous move"><ChevronLeft size={14} /></button>
                  <button onClick={() => setReplayIndex((i) => Math.min(movesList.length, i + 1))} className="btn-secondary p-1.5" aria-label="Next move"><ChevronRight size={14} /></button>
                  <button onClick={() => setReplayIndex(0)} className="btn-secondary p-1.5" aria-label="Start"><Play size={14} /></button>
                </span>
              )}
            </div>
            <MoveList moves={movesList} onJump={(i) => setReplayIndex(i)} />
            <CapturedRow moves={movesList} />
          </div>
        </div>
      </div>
    </div>
  );
}

function resultText(result, match, myId, overState) {
  const winnerId = overState?.winnerId || match.winnerId;
  if (result === 'DRAW') return 'Draw — ½–½';
  if (!myId) return result === 'WHITE_WIN' ? 'White wins 1–0' : 'Black wins 0–1';
  if (winnerId === myId) return 'You won! 🎉';
  return 'You lost';
}

function fenAtPly(moves, ply) {
  const g = new Chess();
  // reconstruct from SAN list
  for (let i = 0; i < ply && i < moves.length; i++) {
    try { g.move(moves[i].san); } catch { break; }
  }
  return g.fen();
}

function PlayerBar({ player, color, clockMs, clockActive, unlimited, isMe }) {
  useTicker(clockActive);
  const [ms, setMs] = useState(clockMs);
  useEffect(() => setMs(clockMs), [clockMs]);
  useEffect(() => {
    if (!clockActive) return;
    const id = setInterval(() => setMs((m) => Math.max(0, m - 100)), 100);
    return () => clearInterval(id);
  }, [clockActive]);

  const danger = ms < 30_000 && !unlimited;
  const display = unlimited ? '∞' : formatMs(ms);
  return (
    <div className="flex items-center gap-3 w-full max-w-[560px]">
      <Avatar username={player?.username || '?'} size="md" online={player?.isOnline} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold truncate">{player?.username} {isMe && <span className="text-royal-500 text-xs font-semibold">(you)</span>}</p>
        <p className="text-xs text-navy-400">{player?.rating ?? ''} · {color}</p>
      </div>
      <span className={clsx(
        'font-mono text-lg font-bold tabular-nums rounded-xl px-3 py-1.5',
        unlimited && 'text-navy-400 bg-navy-50 dark:bg-navy-800/50',
        !unlimited && clockActive ? 'bg-navy-900 dark:bg-navy-700 text-white' : 'bg-navy-100 dark:bg-navy-800 text-navy-600 dark:text-navy-300',
        danger && clockActive && 'bg-red-500 text-white animate-pulse-dot',
      )}>
        {display}
      </span>
    </div>
  );
}

function formatMs(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  if (total < 20) return `${(ms / 1000).toFixed(1)}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function MoveList({ moves, onJump }) {
  if (!moves.length) return <p className="text-xs text-navy-400 text-center py-4">No moves yet — the game just started.</p>;
  const rows = [];
  for (let i = 0; i < moves.length; i += 2) {
    rows.push(
      <button key={i} onClick={() => onJump?.(i + 1)} className="contents text-left">
        <span className="text-navy-400 text-xs w-8">{i / 2 + 1}.</span>
        <span className="hover:text-royal-600 font-semibold">{moves[i]?.san}</span>
        <span className="hover:text-royal-600 font-semibold">{moves[i + 1]?.san || ''}</span>
      </button>,
    );
  }
  return (
    <div className="grid grid-cols-[auto,1fr,1fr] gap-x-2 gap-y-1 text-sm max-h-48 overflow-y-auto thin-scroll pr-1">
      {rows}
    </div>
  );
}

function CapturedRow({ moves }) {
  const captured = useMemo(() => computeCaptured(moves), [moves]);
  const glyphs = { p: '', n: '♘', b: '♗', r: '♖', q: '♕', k: '' };
  const dark = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };
  return (
    <div className="mt-3 pt-3 border-t border-navy-100 dark:border-navy-800 flex items-center gap-4 text-lg leading-none">
      <div className="flex gap-0.5 flex-wrap" title="White captured (black pieces)">
        {captured.byWhite.map((p, i) => <span key={i} className="text-navy-800 dark:text-navy-200">{dark[p]}</span>)}
      </div>
      <div className="flex gap-0.5 flex-wrap" title="Black captured (white pieces)">
        {captured.byBlack.map((p, i) => <span key={i} className="text-navy-400 dark:text-navy-500">{glyphs[p] || p.toUpperCase()}</span>)}
      </div>
      <span className="ml-auto text-xs font-bold text-navy-400">
        {captured.diff > 0 ? `White +${captured.diff}` : captured.diff < 0 ? `Black +${-captured.diff}` : 'Even material'}
      </span>
    </div>
  );
}

function computeCaptured(moves) {
  const values = { p: 1, n: 3, b: 3, r: 5, q: 9 };
  const byWhite = []; const byBlack = [];
  let sw = 0, sb = 0;
  for (const mv of moves) {
    if (!mv.san || !mv.san.includes('x')) continue;
    const piece = mv.san[0].toLowerCase();
    const target = values[piece] !== undefined ? piece : 'p';
    // ply odd => white moved, even => black moved
    if (mv.ply % 2 === 1) { byWhite.push(target); sw += values[target]; }
    else { byBlack.push(target); sb += values[target]; }
  }
  return { byWhite, byBlack, diff: sw - sb };
}

function Chat({ messages, socket, matchId, me }) {
  const [text, setText] = useState('');
  const boxRef = useRef(null);
  useEffect(() => { boxRef.current?.scrollTo(0, boxRef.current.scrollHeight); }, [messages.length]);

  function send(e) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    socket.emit(SOCKETS.CHAT_SEND, { matchId, text: t });
    setText('');
  }

  return (
    <div>
      <div ref={boxRef} className="h-40 lg:h-56 overflow-y-auto thin-scroll space-y-2 pr-1">
        {messages.length === 0 && <p className="text-xs text-navy-400 text-center py-6">Say hello and good luck! 🤝</p>}
        {messages.map((m) => (
          <div key={m.id} className={clsx('text-sm flex flex-col', m.userId === me?.id ? 'items-end' : 'items-start')}>
            <span className="text-[11px] font-bold text-navy-400">{m.username || 'Player'} · {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
            <span className={clsx('rounded-xl px-3 py-1.5 max-w-[85%] break-words',
              m.userId === me?.id ? 'bg-royal-600 text-white' : 'bg-navy-100 dark:bg-navy-800')}>{m.text}</span>
          </div>
        ))}
      </div>
      <form onSubmit={send} className="mt-3 flex gap-2">
        <input className="input !py-2 text-sm" maxLength={300} placeholder="Message…" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn-primary px-3.5 py-2 text-sm shrink-0">Send</button>
      </form>
    </div>
  );
}

function StartButton({ matchId }) {
  const [busy, setBusy] = useState(false);
  return (
    <button disabled={busy} onClick={async () => { setBusy(true); try { await api.post(`/matches/${matchId}/start`); } catch {} finally { setBusy(false); } }}
      className="btn-primary px-4 py-2 text-sm"><Play size={15} /> {busy ? 'Starting…' : 'Start game'}</button>
  );
}

function RescheduleButton({ match, onDone }) {
  const [dt, setDt] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <span className="inline-flex gap-2">
      <input type="datetime-local" className="input !w-auto text-xs py-1.5" onChange={(e) => setDt(e.target.value)} />
      <button disabled={busy || !dt} onClick={async () => {
        setBusy(true);
        try {
          await api.post(`/matches/${match.id}/reschedule`, { proposedAt: new Date(dt).toISOString(), reason: 'Reschedule request' });
          onDone('Reschedule request sent to your opponent');
        } catch (e) {
          onDone(apiError(e));
        } finally { setBusy(false); }
      }} className="btn-secondary px-3 py-1.5 text-xs"><CalendarClock size={13} /> Request</button>
    </span>
  );
}

async function downloadPgn(matchId, match) {
  try {
    const { data } = await api.get(`/matches/${matchId}/pgn`, { responseType: 'text', transformResponse: [(x) => x] });
    const blob = new Blob([data], { type: 'application/x-chess-pgn' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wcl-match-${matchId.slice(0, 8)}.pgn`;
    a.click();
    URL.revokeObjectURL(url);
  } catch (e) {
    alert(apiError(e));
  }
}
