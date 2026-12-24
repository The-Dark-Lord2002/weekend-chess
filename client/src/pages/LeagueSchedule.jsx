import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LeagueShell, FixtureRow, ResultRow } from './LeaguePage.jsx';
import api from '../services/api';
import { Avatar, LoadingCard } from '../components/ui/index.jsx';
import { useCountdown } from '../hooks/useCountdown.js';
import clsx from 'clsx';
import { List, CalendarDays, Clock } from 'lucide-react';

export default function LeagueSchedule() {
  return (
    <LeagueShell>
      {(data) => <ScheduleInner leagueId={data.league.id} data={data} />}
    </LeagueShell>
  );
}

function ScheduleInner({ leagueId, data }) {
  const [view, setView] = useState('list');
  const [schedule, setSchedule] = useState(null);

  useEffect(() => {
    api.get(`/leagues/${leagueId}/standings`).then(({ data: d }) => setSchedule(d)).catch(() => setSchedule({ matches: [] }));
  }, [leagueId]);

  if (!schedule) return <LoadingCard label="Loading schedule…" />;
  const matches = schedule.matches || [];

  const byRound = new Map();
  for (const m of matches) {
    if (!byRound.has(m.roundNumber)) byRound.set(m.roundNumber, []);
    byRound.get(m.roundNumber).push(m);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-display font-bold">Schedule — Season {data.currentSeason?.number ?? '—'}</h2>
        <div className="flex gap-1 bg-navy-100 dark:bg-navy-800 rounded-xl p-1">
          <button onClick={() => setView('list')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${view === 'list' ? 'bg-white dark:bg-navy-900 shadow' : ''}`}><List size={14} /> List</button>
          <button onClick={() => setView('calendar')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition ${view === 'calendar' ? 'bg-white dark:bg-navy-900 shadow' : ''}`}><CalendarDays size={14} /> Calendar</button>
        </div>
      </div>

      {view === 'list' ? (
        <div className="space-y-4">
          {[...byRound.entries()].map(([round, ms]) => (
            <section key={round} className="card p-5">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-display font-bold text-royal-600 dark:text-royal-300">Round {round}</h3>
                <span className="text-xs text-navy-400 flex items-center gap-1"><Clock size={12} /> {new Date(ms[0].scheduledAt).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</span>
              </div>
              <div className="space-y-1">
                {ms.map((m) => m.status === 'SCHEDULED' || m.status === 'IN_PROGRESS'
                  ? <FixtureRow key={m.id} match={m} players={data.players} />
                  : <ResultRow key={m.id} match={m} players={data.players} />)}
              </div>
            </section>
          ))}
          {byRound.size === 0 && <p className="card p-8 text-center text-sm text-navy-400">No schedule yet — the season has not started.</p>}
        </div>
      ) : (
        <CalendarView matches={matches} players={data.players} />
      )}
    </div>
  );
}

function CalendarView({ matches, players }) {
  const now = new Date();
  const [month, setMonth] = useState(new Date(now.getFullYear(), now.getMonth(), 1));

  const monthMatches = matches.filter((m) => {
    const d = new Date(m.scheduledAt);
    return d.getFullYear() === month.getFullYear() && d.getMonth() === month.getMonth();
  });

  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const startBlank = (first.getDay() + 6) % 7; // Monday-first grid

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between mb-4">
        <button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="btn-secondary px-3 py-1.5 text-sm">←</button>
        <h3 className="font-display font-bold">{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h3>
        <button onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="btn-secondary px-3 py-1.5 text-sm">→</button>
      </div>
      <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-navy-400 mb-1">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d}>{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: startBlank }).map((_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
          const dayMatches = monthMatches.filter((m) => new Date(m.scheduledAt).getDate() === day);
          const d = new Date(month.getFullYear(), month.getMonth(), day);
          const isWeekend = d.getDay() === 5 || d.getDay() === 6 || d.getDay() === 0;
          const isToday = d.toDateString() === now.toDateString();
          return (
            <div key={day} className={clsx(
              'min-h-[64px] rounded-lg border p-1.5 text-left',
              isWeekend ? 'bg-royal-50/70 dark:bg-royal-900/20 border-royal-100 dark:border-royal-900/50' : 'border-navy-100 dark:border-navy-800',
              isToday && 'ring-2 ring-royal-400',
            )}>
              <span className={clsx('text-[11px] font-bold', isWeekend ? 'text-royal-600 dark:text-royal-300' : 'text-navy-400')}>{day}</span>
              {dayMatches.map((m) => {
                const white = players.find((p) => p.id === m.whiteId);
                const black = players.find((p) => p.id === m.blackId);
                const live = m.status === 'IN_PROGRESS';
                const done = m.status === 'COMPLETED' || m.status === 'FORFEITED';
                return (
                  <Link key={m.id} to={`/game/${m.id}`} title={`${white?.username} vs ${black?.username} — ${new Date(m.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                    className={clsx('block mt-1 rounded px-1 py-0.5 text-[10px] font-bold truncate',
                      live ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                      : done ? 'bg-navy-100 text-navy-500 dark:bg-navy-800 dark:text-navy-400 line-through'
                      : 'bg-royal-100 text-royal-700 dark:bg-royal-900/50 dark:text-royal-300')}>
                    {live ? '● ' : ''}{white?.username?.slice(0, 6)}–{black?.username?.slice(0, 6)}
                  </Link>
                );
              })}
            </div>
          );
        })}
      </div>
      <div className="flex gap-4 mt-4 text-[11px] text-navy-400">
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-royal-100 dark:bg-royal-900/50" /> Scheduled</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-emerald-100" /> Live</span>
        <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-navy-100" /> Finished</span>
      </div>
    </div>
  );
}
