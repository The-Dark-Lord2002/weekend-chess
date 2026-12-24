import LocalBoard from './LocalBoard';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Chess } from 'chess.js';
import { Chessboard } from 'react-chessboard';
import { Crown, Users, CalendarDays, Trophy, Zap, ShieldCheck, ArrowRight, Plus, LogIn, Swords } from 'lucide-react';

// A short famous miniature (Legal's mate setup) replayed on the landing board.
const DEMO_MOVES = ['e2e4', 'e7e5', 'f1c4', 'd7d6', 'd1h5', 'b8c6', 'h5f7'];

export default function Landing({ local = false }) {
  const [game] = useState(() => new Chess());
  const [fen, setFen] = useState(game.fen());

  useEffect(() => {
    if (local) return;
    let i = 0;
    const id = setInterval(() => {
      i = (i + 1) % (DEMO_MOVES.length + 1);
      const g = new Chess();
      for (let j = 0; j < i; j++) g.move(DEMO_MOVES[j]);
      setFen(g.fen());
    }, 1600);
    return () => clearInterval(id);
  }, [local]);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-royal-600 via-royal-700 to-navy-900" />
        <div className="absolute inset-0 opacity-30 [background:radial-gradient(circle_at_20%_20%,rgba(255,255,255,0.25),transparent_45%)]" />
        <div className="relative max-w-6xl mx-auto px-4 py-16 md:py-24 grid md:grid-cols-2 gap-10 items-center">
          <div className="text-white">
            <span className="badge bg-white/15 text-white mb-4"><Zap size={13} /> {local ? "Two players · One device" : "Real-time multiplayer"}</span>
            <h1 className="font-display text-4xl md:text-5xl xl:text-6xl font-extrabold leading-tight tracking-tight">
              Your private chess league.<br />
              <span className="text-royal-200">Every weekend.</span>
            </h1>
            {local ? <div className="mt-5 text-royal-100">
              <p className="text-lg">Play both sides on this device. Tap a piece and its destination or drag it to move.</p>
              <p className="mt-4 text-sm">This demo saves your game in this browser. Online leagues require the full server.</p>
              <a className="btn bg-white text-royal-700 mt-5" href="#play">Play chess</a>
            </div> : <>
            <p className="mt-5 text-lg text-royal-100/90 max-w-md">
              Create a league with your friends, get an automatic round-robin
              schedule, play live rated games and crown a champion at the end of
              the season.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className="btn bg-white text-royal-700 hover:bg-royal-50 px-6 py-3 text-base">
                <Plus size={18} /> Create a League
              </Link>
              <Link to="/join" className="btn bg-white/10 text-white border border-white/30 hover:bg-white/20 px-6 py-3 text-base">
                <LogIn size={18} /> Join with Code
              </Link>
            </div>
            <p className="mt-4 text-sm text-royal-200/80">Free forever for private leagues · 2–16 players</p></>}
          </div>

          {local ? <LocalBoard /> : (
          <div className="relative mx-auto w-full max-w-sm">
            <div className="card p-3 rotate-1 hover:rotate-0 transition-transform duration-300 shadow-2xl">
              <Chessboard
                id="landing-board"
                position={fen}
                boardWidth={420}
                customDarkSquareStyle={{ backgroundColor: '#5c1cc4' }}
                customLightSquareStyle={{ backgroundColor: '#e2e9f5' }}
                arePiecesDraggable={false}
              />
              <p className="text-center text-xs font-semibold text-navy-400 pt-2">Watch: Legal's mate in 4 moves</p>
            </div>
            <div className="absolute -bottom-4 -left-4 card px-4 py-2 shadow-card-hover flex items-center gap-2 text-sm font-bold">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse-dot" /> Live sync
            </div>
          </div>
          )}
        </div>
      </section>

      {/* Features */}
      <section className="max-w-6xl mx-auto px-4 py-16">
        <h2 className="section-title text-center">{local ? "Full league features" : "Everything a league needs"}</h2>
        <p className="text-center text-navy-500 dark:text-navy-400 mt-2 max-w-xl mx-auto">
          From the first invite to the final standings — the whole season in one place.
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-10">
          {[
            { icon: Users, title: 'Private Leagues', text: 'Invite-only leagues for 2–16 friends with a unique join code.' },
            { icon: CalendarDays, title: 'Auto Scheduling', text: 'Round-robin fixtures on Friday, Saturday or Sunday — balanced colours, byes handled.' },
            { icon: Zap, title: 'Live Games', text: 'Server-authoritative chess with clocks, chat, spectators and reconnection.' },
            { icon: Trophy, title: 'Season Champion', text: 'Live standings with head-to-head and Sonneborn-Berger tie-breaks.' },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="card card-hover p-6">
              <span className="w-11 h-11 rounded-xl bg-royal-50 dark:bg-royal-900/40 text-royal-600 dark:text-royal-300 flex items-center justify-center">
                <Icon size={22} />
              </span>
              <h3 className="font-display font-bold mt-4">{title}</h3>
              <p className="text-sm text-navy-500 dark:text-navy-400 mt-1.5 leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="bg-navy-100/60 dark:bg-navy-900/40 py-16">
        <div className="max-w-6xl mx-auto px-4">
          <h2 className="section-title text-center">How it works</h2>
          <div className="grid md:grid-cols-4 gap-6 mt-10">
            {[
              { n: 1, title: 'Create your league', text: 'Name it, pick weekend match days, time control and league size.' },
              { n: 2, title: 'Invite your friends', text: 'Share the private join code — they register and join in seconds.' },
              { n: 3, title: 'Start the season', text: 'The full round-robin schedule is generated automatically.' },
              { n: 4, title: 'Play & win', text: 'Meet online every weekend. Standings update after every game.' },
            ].map((s) => (
              <div key={s.n} className="relative card p-6">
                <span className="font-display text-4xl font-extrabold text-royal-200 dark:text-royal-800">{s.n}</span>
                <h3 className="font-display font-bold mt-2">{s.title}</h3>
                <p className="text-sm text-navy-500 dark:text-navy-400 mt-1.5">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {local ? <div className="text-center pb-12"><a className="btn-primary" href="https://github.com/The-Dark-Lord2002/weekend-chess">Get the full league app</a></div> : (
      <section className="max-w-3xl mx-auto px-4 py-20 text-center">
        <ShieldCheck size={40} className="mx-auto text-royal-500" />
        <h2 className="section-title mt-4">Ready for the first weekend?</h2>
        <p className="text-navy-500 dark:text-navy-400 mt-3">
          Secure JWT auth, server-validated moves, persistent game history —
          built for real competition between friends.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/register" className="btn-primary px-6 py-3 text-base">
            Get started free <ArrowRight size={18} />
          </Link>
          <Link to="/leaderboard" className="btn-secondary px-6 py-3 text-base">
            <Swords size={18} /> See the leaderboard
          </Link>
        </div>
      </section>)}
    </div>
  );
}
