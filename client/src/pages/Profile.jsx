import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../services/api';
import { Avatar, LoadingCard, EmptyState, StatPill } from '../components/ui/index.jsx';
import { Flame, Trophy, Star, TrendingUp, Swords, Target } from 'lucide-react';

export default function Profile() {
  const { username } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    setData(null);
    api.get(`/users/${username}`).then(({ data }) => setData(data)).catch((e) => setError(e?.response?.data?.error || 'Player not found'));
  }, [username]);

  if (error) return <div className="max-w-4xl mx-auto px-4 py-10"><EmptyState title="Player not found" subtitle={error} /></div>;
  if (!data) return <div className="max-w-4xl mx-auto px-4 py-10"><LoadingCard label="Loading profile…" /></div>;

  const { user, profile, ratingHistory, achievements, recent, upcoming } = data;
  const winPct = profile?.totalGames ? Math.round((profile.wins / profile.totalGames) * 100) : 0;

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="card p-6 flex flex-wrap items-center gap-5">
        <Avatar username={user.username} size="xl" online={user.isOnline} />
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-bold">{user.username}</h1>
          <p className="text-sm text-navy-500 dark:text-navy-400">
            Joined {new Date(user.createdAt).toLocaleDateString()} · {user.isOnline ? <span className="text-emerald-500 font-semibold">online now</span> : `last seen ${new Date(user.lastSeenAt).toLocaleDateString()}`}
          </p>
          {profile?.bio && <p className="text-sm mt-2 text-navy-600 dark:text-navy-300">{profile.bio}</p>}
        </div>
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-navy-400">Rating</p>
          <p className="font-display text-4xl font-extrabold text-royal-600 dark:text-royal-300">{profile?.rating ?? 1200}</p>
          <p className="text-xs text-navy-400">peak {profile?.peakRating ?? 1200}</p>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatPill label="Total games" value={profile?.totalGames ?? 0} />
        <StatPill label="Wins" value={profile?.wins ?? 0} accent="text-emerald-600" />
        <StatPill label="Win rate" value={`${winPct}%`} accent="text-royal-600" />
        <StatPill label="Best streak" value={<span className="flex items-center gap-1">{profile?.bestWinStreak ?? 0} <Flame size={18} className="text-orange-500" /></span>} />
      </div>

      {/* Rating history */}
      <section className="card p-5">
        <h2 className="font-display font-bold flex items-center gap-2 mb-3"><TrendingUp size={17} className="text-royal-500" /> Rating history</h2>
        {ratingHistory.length < 2
          ? <p className="text-sm text-navy-400 py-6 text-center">Play more rated games to see the rating curve.</p>
          : <RatingChart history={ratingHistory} />}
      </section>

      {/* Achievements */}
      <section className="card p-5">
        <h2 className="font-display font-bold flex items-center gap-2 mb-3"><Star size={17} className="text-amber-500" /> Achievements</h2>
        {achievements.length === 0
          ? <p className="text-sm text-navy-400 py-4 text-center">No achievements yet — win your first game!</p>
          : <div className="flex flex-wrap gap-2">
            {achievements.map((a) => (
              <span key={a.id} className="badge bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300 px-3 py-1.5">
                <Trophy size={13} /> {a.label}
              </span>
            ))}
          </div>}
      </section>

      {/* Upcoming */}
      {upcoming.length > 0 && (
        <section className="card p-5">
          <h2 className="font-display font-bold flex items-center gap-2 mb-3"><Target size={17} className="text-royal-500" /> Upcoming matches</h2>
          <div className="space-y-2">
            {upcoming.map((m) => (
              <Link key={m.id} to={`/game/${m.id}`} className="flex items-center gap-3 text-sm hover:bg-navy-50 dark:hover:bg-navy-800/50 rounded-xl p-2 -mx-2">
                <Avatar username={m.opponent?.username || '?'} size="sm" />
                <span className="font-semibold flex-1 truncate">vs {m.opponent?.username}</span>
                <span className="text-xs text-navy-400">{new Date(m.scheduledAt).toLocaleString()}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Match history */}
      <section className="card p-5">
        <h2 className="font-display font-bold flex items-center gap-2 mb-3"><Swords size={17} className="text-royal-500" /> Match history</h2>
        {recent.length === 0
          ? <p className="text-sm text-navy-400 py-4 text-center">No completed games yet.</p>
          : <div className="space-y-1">
            {recent.map((m) => {
              const draw = m.result === 'DRAW';
              const won = m.winnerId === user.id;
              return (
                <Link key={m.id} to={`/game/${m.id}`} className="flex items-center gap-3 text-sm hover:bg-navy-50 dark:hover:bg-navy-800/50 rounded-xl p-2 -mx-2">
                  <span className={`badge w-8 justify-center ${draw ? 'bg-navy-100 dark:bg-navy-800' : won ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300' : 'bg-red-100 text-red-600 dark:bg-red-500/20 dark:text-red-300'}`}>
                    {draw ? '½' : won ? 'W' : 'L'}
                  </span>
                  <Avatar username={m.opponent?.username || '?'} size="sm" />
                  <span className="font-semibold flex-1 truncate">vs {m.opponent?.username}</span>
                  <span className="text-xs text-navy-400 capitalize hidden sm:inline">{(m.endReason || '').toLowerCase().replace(/_/g, ' ')}</span>
                  <span className="text-xs text-navy-400 shrink-0">{new Date(m.endedAt || m.scheduledAt).toLocaleDateString()}</span>
                </Link>
              );
            })}
          </div>}
      </section>
    </div>
  );
}

function RatingChart({ history }) {
  const w = 720, h = 160, pad = 24;
  const ratings = history.map((r) => r.rating);
  const min = Math.min(...ratings) - 25;
  const max = Math.max(...ratings) + 25;
  const x = (i) => pad + (i / (history.length - 1)) * (w - pad * 2);
  const y = (r) => h - pad - ((r - min) / (max - min)) * (h - pad * 2);
  const points = history.map((r, i) => `${x(i)},${y(r.rating)}`).join(' ');
  const first = ratings[0], last = ratings[ratings.length - 1];
  const up = last >= first;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label="Rating history">
      <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="currentColor" className="text-navy-200 dark:text-navy-700" strokeWidth="1" />
      <polyline points={points} fill="none" stroke={up ? '#10b981' : '#ef4444'} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {history.map((r, i) => (
        <circle key={r.id || i} cx={x(i)} cy={y(r.rating)} r="3.5" fill={up ? '#10b981' : '#ef4444'}>
          <title>{r.rating} ({r.change >= 0 ? '+' : ''}{r.change})</title>
        </circle>
      ))}
      <text x={pad} y={pad - 8} className="fill-navy-400" fontSize="11">{max - 25}</text>
      <text x={pad} y={h - 6} className="fill-navy-400" fontSize="11">{min + 25}</text>
    </svg>
  );
}
