import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../context/AuthContext.jsx';
import { Avatar, StatPill, LoadingCard, EmptyState, FormDots } from '../components/ui/index.jsx';
import { useCountdown } from '../hooks/useCountdown.js';
import { Swords, Trophy, CalendarDays, Plus, Users, Timer, Flame, Target, Star } from 'lucide-react';

export default function Dashboard() {
  const { user, profile } = useAuth();
  const [leagues, setLeagues] = useState(null);
  const [matches, setMatches] = useState(null);

  useEffect(() => {
    api.get('/leagues').then(({ data }) => setLeagues(data.leagues)).catch(() => setLeagues([]));
    api.get('/matches').then(({ data }) => setMatches(data)).catch(() => setMatches({ upcoming: [], recent: [] }));
  }, []);

  if (!leagues || !matches) {
    return <div className="max-w-6xl mx-auto px-4 py-10 space-y-4"><LoadingCard /><LoadingCard /></div>;
  }

  const winPct = profile && profile.totalGames ? Math.round((profile.wins / profile.totalGames) * 100) : 0;
  const nextMatch = matches.upcoming?.[0];

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-8 animate-fade-in">
      {/* Welcome */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Welcome back, {user.username}!</h1>
          <p className="text-navy-500 dark:text-navy-400 mt-1">
            {nextMatch ? 'Your next match is coming up.' : 'No matches scheduled — time to start a league!'}
          </p>
        </div>
        <div className="flex gap-2">
          <Link to="/leagues/new" className="btn-primary px-4 py-2.5 text-sm"><Plus size={16} /> New League</Link>
          <Link to="/join" className="btn-secondary px-4 py-2.5 text-sm">Join League</Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatPill label="Rating" value={profile?.rating ?? 1200} accent="text-royal-600" />
        <StatPill label="Games" value={profile?.totalGames ?? 0} />
        <StatPill label="Wins" value={profile?.wins ?? 0} accent="text-emerald-600" />
        <StatPill label="Losses" value={profile?.losses ?? 0} accent="text-red-500" />
        <StatPill label="Draws" value={profile?.draws ?? 0} accent="text-navy-500" />
        <StatPill label="Win %" value={`${winPct}%`} accent="text-amber-500" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <StatPill label="Current Streak" value={`${profile?.winStreak ?? 0} 🔥`} />
        <StatPill label="Best Streak" value={profile?.bestWinStreak ?? 0} />
        <StatPill label="Championships" value={profile?.championships ?? 0} accent="text-amber-500" />
      </div>

      {/* Next match countdown */}
      {nextMatch && <NextMatchCard match={nextMatch} />}

      <div className="grid lg:grid-cols-2 gap-8">
        {/* My leagues */}
        <section>
          <h2 className="font-display font-bold text-lg mb-3 flex items-center gap-2"><Users size={18} className="text-royal-500" /> My Leagues</h2>
          {leagues.length === 0 ? (
            <EmptyState icon={Trophy} title="No leagues yet" subtitle="Create a private league and invite your friends — or join one with a code.">
              <Link to="/leagues/new" className="btn-primary mt-2 px-5 py-2.5 text-sm"><Plus size={16} /> Create your first league</Link>
            </EmptyState>
          ) : (
            <div className="space-y-3">
              {leagues.map(({ league, role, memberCount, currentSeason, myRank }) => (
                <Link key={league.id} to={`/league/${league.id}`} className="card card-hover p-4 flex items-center gap-4 block">
                  <span className="w-12 h-12 rounded-xl bg-royal-100 dark:bg-royal-900/50 text-royal-600 dark:text-royal-300 flex items-center justify-center font-display font-extrabold text-lg">
                    {league.name.slice(0, 1)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold truncate">{league.name}</p>
                    <p className="text-xs text-navy-500 dark:text-navy-400">
                      {memberCount}/{league.maxPlayers} players · {league.format === 'DOUBLE' ? 'Double' : 'Single'} round-robin
                      {currentSeason ? ` · Season ${currentSeason.number} live` : ' · Not started'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    {role === 'ADMIN' && <span className="badge bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 mb-1">Admin</span>}
                    {myRank && <p className="text-xs font-bold text-navy-400">Rank #{myRank}</p>}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Recent results */}
        <section>
          <h2 className="font-display font-bold text-lg mb-3 flex items-center gap-2"><Swords size={18} className="text-royal-500" /> Recent Results</h2>
          {matches.recent?.length === 0 ? (
            <EmptyState icon={Star} title="No games yet" subtitle="Your finished matches will appear here with replays and PGN downloads." />
          ) : (
            <div className="space-y-3">
              {matches.recent.map((m) => {
                const iWon = m.winnerId === user.id;
                const draw = m.result === 'DRAW';
                return (
                  <Link key={m.id} to={`/game/${m.id}`} className="card card-hover p-4 flex items-center gap-3 block">
                    <span className={`badge w-10 justify-center ${draw ? 'bg-navy-100 dark:bg-navy-800' : iWon ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300' : 'bg-red-100 text-red-600 dark:bg-red-500/20 dark:text-red-300'}`}>
                      {draw ? '½' : iWon ? 'W' : 'L'}
                    </span>
                    <Avatar username={m.opponent?.username || '?'} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold truncate">vs {m.opponent?.username || '—'}</p>
                      <p className="text-xs text-navy-400">{m.endReason?.replace(/_/g, ' ').toLowerCase()} · round {m.roundNumber}</p>
                    </div>
                    <span className="text-xs text-navy-400 shrink-0">{new Date(m.endedAt || m.scheduledAt).toLocaleDateString()}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Upcoming matches */}
      <section>
        <h2 className="font-display font-bold text-lg mb-3 flex items-center gap-2"><CalendarDays size={18} className="text-royal-500" /> Upcoming Matches</h2>
        {matches.upcoming?.length === 0 ? (
          <EmptyState icon={Timer} title="Nothing scheduled" subtitle="Matches appear here once a league season starts." />
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {matches.upcoming.map((m) => <UpcomingRow key={m.id} match={m} />)}
          </div>
        )}
      </section>
    </div>
  );
}

function NextMatchCard({ match }) {
  const cd = useCountdown(match.scheduledAt);
  return (
    <Link to={`/game/${match.id}`} className="block card card-hover p-6 bg-gradient-to-r from-royal-600 to-navy-800 text-white border-0 overflow-hidden relative">
      <div className="absolute inset-0 opacity-25 [background:radial-gradient(circle_at_85%_30%,rgba(255,255,255,0.35),transparent_50%)]" />
      <div className="relative flex flex-wrap items-center gap-6 justify-between">
        <div>
          <p className="text-royal-200 text-xs font-bold uppercase tracking-widest flex items-center gap-2"><Flame size={14} /> Next match</p>
          <p className="font-display text-xl font-bold mt-1 flex items-center gap-2">
            <Swords size={18} /> vs {match.opponent?.username}
          </p>
          <p className="text-sm text-royal-100/90 mt-1">
            You play <strong>{match.myColor}</strong> · {new Date(match.scheduledAt).toLocaleString()}
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs text-royal-200 font-semibold uppercase tracking-wide">Starts in</p>
          <p className="font-display text-3xl font-extrabold tabular-nums mt-1">{cd.label}</p>
        </div>
      </div>
    </Link>
  );
}

function UpcomingRow({ match }) {
  const cd = useCountdown(match.scheduledAt);
  return (
    <Link to={`/game/${match.id}`} className="card card-hover p-4 flex items-center gap-3">
      <Avatar username={match.opponent?.username || '?'} size="md" online={match.opponent?.isOnline} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold truncate">vs {match.opponent?.username} <span className="text-navy-400 font-normal">({match.opponent?.rating})</span></p>
        <p className="text-xs text-navy-400">{new Date(match.scheduledAt).toLocaleString()}</p>
      </div>
      {match.status === 'IN_PROGRESS'
        ? <span className="badge bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300 animate-pulse-dot">Live now</span>
        : <span className="text-xs font-bold text-royal-600 dark:text-royal-300 shrink-0">{cd.label}</span>}
    </Link>
  );
}
