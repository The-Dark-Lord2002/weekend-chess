import { Link, useNavigate } from 'react-router-dom';
import { useLeague } from '../hooks/useLeague.js';
import { LeagueNav } from '../components/layout/LeagueNav.jsx';
import { StandingsTable } from '../components/board/StandingsTable.jsx';
import { Avatar, LoadingCard, EmptyState } from '../components/ui/index.jsx';
import { useCountdown } from '../hooks/useCountdown.js';
import api from '../services/api';
import { useState } from 'react';
import { Users, Copy, Check, Swords, CalendarDays, Play, Trophy, UserMinus } from 'lucide-react';

export function LeagueShell({ children, activeTab }) {
  const { data, error, loading, leagueId } = useLeague();
  if (loading) return <div className="max-w-6xl mx-auto px-4 py-10"><LoadingCard label="Loading league…" /></div>;
  if (error) return <div className="max-w-6xl mx-auto px-4 py-10"><EmptyState title="League not found" subtitle={error} /></div>;

  const { league, myRole } = data;
  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-center gap-4">
        <span className="w-14 h-14 rounded-2xl bg-gradient-to-br from-royal-500 to-navy-700 text-white flex items-center justify-center font-display text-2xl font-extrabold">
          {league.name.slice(0, 1)}
        </span>
        <div className="min-w-0">
          <h1 className="font-display text-2xl md:text-3xl font-bold truncate">{league.name}</h1>
          {league.description && <p className="text-sm text-navy-500 dark:text-navy-400 truncate max-w-xl">{league.description}</p>}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <InviteChip code={league.joinCode} />
        </div>
      </div>
      <LeagueNav leagueId={leagueId} isAdmin={myRole === 'ADMIN'} />
      {children(data)}
    </div>
  );
}

function InviteChip({ code }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard?.writeText(`${location.origin}/join/${code}`); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      className="btn-secondary text-xs px-3 py-2 font-mono"
      title="Copy invitation link"
    >
      {copied ? <Check size={14} /> : <Copy size={14} />} {code}
    </button>
  );
}

export default function LeaguePage() {
  return (
    <LeagueShell>
      {(data) => <LeagueOverview data={data} />}
    </LeagueShell>
  );
}

function LeagueOverview({ data }) {
  const { league, players, standings, upcoming, recent, currentSeason, myRole, isMember } = data;
  const activePlayers = players.filter((p) => p);
  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        {/* Season status */}
        <SeasonCard league={league} currentSeason={currentSeason} myRole={myRole} activeCount={activePlayers.length} />

        {/* Standings preview */}
        <section className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-bold flex items-center gap-2"><Trophy size={17} className="text-amber-500" /> Standings</h2>
            <Link to={`/league/${league.id}/standings`} className="text-xs font-bold text-royal-600 dark:text-royal-300 hover:underline">Full table →</Link>
          </div>
          <StandingsTable standings={standings} compact />
        </section>

        {/* Upcoming fixtures */}
        <section className="card p-5">
          <h2 className="font-display font-bold flex items-center gap-2 mb-3"><CalendarDays size={17} className="text-royal-500" /> Upcoming Fixtures</h2>
          {upcoming.length === 0
            ? <p className="text-sm text-navy-400 py-4 text-center">No upcoming matches{currentSeason ? '.' : ' — the season has not started yet.'}</p>
            : <div className="space-y-2">
              {upcoming.map((m) => <FixtureRow key={m.id} match={m} players={players} />)}
            </div>}
          {currentSeason && <Link to={`/league/${league.id}/schedule`} className="block text-center text-xs font-bold text-royal-600 dark:text-royal-300 hover:underline mt-3">See full schedule →</Link>}
        </section>
      </div>

      <div className="space-y-6">
        {/* Members */}
        <section className="card p-5">
          <h2 className="font-display font-bold flex items-center gap-2 mb-3"><Users size={17} className="text-royal-500" /> Members ({activePlayers.length}/{league.maxPlayers})</h2>
          <div className="space-y-2.5">
            {activePlayers.map((p) => (
              <Link key={p.id} to={`/u/${p.username}`} className="flex items-center gap-3 hover:bg-navy-50 dark:hover:bg-navy-800/50 rounded-xl p-1.5 -mx-1.5 transition">
                <Avatar username={p.username} size="md" online={p.isOnline} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold truncate">{p.username} {p.role === 'ADMIN' && <span className="badge bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 ml-1">Admin</span>}</p>
                  <p className="text-xs text-navy-400">{p.rating} rating</p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Recent results */}
        <section className="card p-5">
          <h2 className="font-display font-bold flex items-center gap-2 mb-3"><Swords size={17} className="text-royal-500" /> Recent Results</h2>
          {recent.length === 0
            ? <p className="text-sm text-navy-400 py-4 text-center">No games played yet.</p>
            : <div className="space-y-2">
              {recent.map((m) => <ResultRow key={m.id} match={m} players={players} />)}
            </div>}
        </section>
      </div>
    </div>
  );
}

function SeasonCard({ league, currentSeason, myRole, activeCount }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const cd = useCountdown(null);

  async function startSeason() {
    if (!window.confirm(`Start the season with ${activeCount} players? The full round-robin schedule will be generated.`)) return;
    setBusy(true); setErr('');
    try {
      await api.post(`/leagues/${league.id}/season`, {});
      navigate(0);
    } catch (e) {
      setErr(e?.response?.data?.error || 'Could not start the season');
      setBusy(false);
    }
  }

  return (
    <section className={`card p-6 ${currentSeason ? '' : 'bg-gradient-to-r from-royal-50 to-navy-50 dark:from-royal-900/20 dark:to-navy-900/40'}`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-royal-500">Season {currentSeason ? currentSeason.number : '—'}</p>
          <p className="font-display text-xl font-bold mt-1">
            {currentSeason ? 'In progress' : activeCount < 2 ? 'Waiting for players…' : 'Ready to start'}
          </p>
          <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">
            {currentSeason
              ? `Started ${new Date(currentSeason.startDate).toLocaleDateString()}`
              : `${league.matchDays.join(' · ')} at ${String(league.matchHour).padStart(2, '0')}:${String(league.matchMinute).padStart(2, '0')} · ${league.timeControl}`}
          </p>
          {err && <p className="text-xs text-red-500 mt-2">{err}</p>}
        </div>
        {myRole === 'ADMIN' && !currentSeason && (
          <button onClick={startSeason} disabled={busy || activeCount < 2} className="btn-primary px-5 py-3">
            <Play size={17} /> {busy ? 'Generating…' : 'Start Season'}
          </button>
        )}
        {myRole === 'ADMIN' && currentSeason && (
          <Link to={`/league/${league.id}/admin`} className="btn-secondary px-4 py-2.5 text-sm">Manage season</Link>
        )}
      </div>
    </section>
  );
}

export function FixtureRow({ match, players }) {
  const cd = useCountdown(match.scheduledAt);
  const white = players.find((p) => p.id === match.whiteId);
  const black = players.find((p) => p.id === match.blackId);
  return (
    <Link to={`/game/${match.id}`} className="flex items-center gap-2 rounded-xl p-2.5 -mx-2.5 hover:bg-navy-50 dark:hover:bg-navy-800/50 transition text-sm">
      <span className="w-8 text-center text-[11px] font-bold text-navy-400">R{match.roundNumber}</span>
      <Avatar username={white?.username || '?'} size="sm" />
      <span className="font-semibold truncate flex-1">{white?.username}</span>
      <span className="text-xs text-navy-400">vs</span>
      <span className="font-semibold truncate flex-1 text-right">{black?.username}</span>
      <Avatar username={black?.username || '?'} size="sm" />
      <span className={`text-xs font-bold w-20 text-right shrink-0 ${match.status === 'IN_PROGRESS' ? 'text-emerald-500' : 'text-royal-600 dark:text-royal-300'}`}>
        {match.status === 'IN_PROGRESS' ? 'Live' : cd.label}
      </span>
    </Link>
  );
}

export function ResultRow({ match, players }) {
  const white = players.find((p) => p.id === match.whiteId);
  const black = players.find((p) => p.id === match.blackId);
  const score = match.result === 'WHITE_WIN' ? '1–0' : match.result === 'BLACK_WIN' ? '0–1' : match.result === 'DRAW' ? '½–½' : '—';
  return (
    <Link to={`/game/${match.id}`} className="flex items-center gap-2 rounded-xl p-2.5 -mx-2.5 hover:bg-navy-50 dark:hover:bg-navy-800/50 transition text-sm">
      <span className="w-8 text-center text-[11px] font-bold text-navy-400">R{match.roundNumber}</span>
      <span className="font-semibold truncate flex-1">{white?.username}</span>
      <span className="badge bg-navy-100 dark:bg-navy-800 font-mono shrink-0">{score}</span>
      <span className="font-semibold truncate flex-1 text-right">{black?.username}</span>
    </Link>
  );
}
