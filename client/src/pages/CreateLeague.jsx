import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import { TIME_CONTROLS, MATCH_DAYS, MAX_PLAYERS_OPTIONS } from 'shared/constants';
import { Crown, Users, CalendarDays, Clock, Swords } from 'lucide-react';

const TIMEZONES = ['UTC', 'Europe/London', 'Europe/Berlin', 'Europe/Madrid', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney'];

export default function CreateLeague() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '', description: '', maxPlayers: 8, timezone: 'UTC',
    matchDays: ['SATURDAY'], matchHour: 18, matchMinute: 0,
    timeControl: '10+0', format: 'SINGLE',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggleDay = (d) => setForm((f) => ({
    ...f,
    matchDays: f.matchDays.includes(d) ? f.matchDays.filter((x) => x !== d) : [...f.matchDays, d],
  }));

  const players = form.maxPlayers;
  const rounds = form.format === 'DOUBLE' ? (players % 2 === 0 ? players - 1 : players) * 2 : (players % 2 === 0 ? players - 1 : players);
  const games = form.format === 'DOUBLE' ? players * (players - 1) : (players * (players - 1)) / 2;

  async function onSubmit(e) {
    e.preventDefault();
    if (!form.matchDays.length) return setError('Pick at least one match day');
    setBusy(true); setError('');
    try {
      const { data } = await api.post('/leagues', form);
      navigate(`/league/${data.league.id}`);
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not create the league.');
      setBusy(false);
    }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 animate-fade-in">
      <h1 className="font-display text-3xl font-bold flex items-center gap-3">
        <span className="w-10 h-10 rounded-xl bg-royal-600 text-white flex items-center justify-center"><Crown size={20} /></span>
        Create a League
      </h1>
      <p className="text-navy-500 dark:text-navy-400 mt-2">Set the rules — your friends just join and play.</p>

      {error && <div className="mt-4 rounded-xl bg-red-50 dark:bg-red-500/10 text-red-600 text-sm px-4 py-3">{error}</div>}

      <form onSubmit={onSubmit} className="mt-6 space-y-6">
        <div className="card p-6 space-y-4">
          <h2 className="font-display font-bold flex items-center gap-2"><Swords size={18} className="text-royal-500" /> Basics</h2>
          <div>
            <label className="label" htmlFor="name">League name</label>
            <input id="name" required minLength={3} maxLength={60} className="input" placeholder="Friday Knights" value={form.name} onChange={(e) => set('name', e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="desc">Description (optional)</label>
            <textarea id="desc" maxLength={500} rows={2} className="input resize-none" placeholder="Casual rapid games among colleagues — all skill levels welcome!" value={form.description} onChange={(e) => set('description', e.target.value)} />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="label"><Users size={12} className="inline mr-1" />Max players</label>
              <div className="flex flex-wrap gap-2">
                {MAX_PLAYERS_OPTIONS.map((n) => (
                  <button type="button" key={n} onClick={() => set('maxPlayers', n)}
                    className={`w-11 h-11 rounded-xl text-sm font-bold transition ${form.maxPlayers === n ? 'bg-royal-600 text-white shadow-glow' : 'bg-navy-100 dark:bg-navy-800 hover:bg-navy-200 dark:hover:bg-navy-700'}`}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="label">Season format</label>
              <div className="flex gap-2">
                {[['SINGLE', 'Single round-robin'], ['DOUBLE', 'Double round-robin']].map(([v, label]) => (
                  <button type="button" key={v} onClick={() => set('format', v)}
                    className={`flex-1 py-2.5 rounded-xl text-xs font-bold transition ${form.format === v ? 'bg-royal-600 text-white' : 'bg-navy-100 dark:bg-navy-800 hover:bg-navy-200 dark:hover:bg-navy-700'}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <p className="text-xs text-navy-500 dark:text-navy-400 bg-navy-50 dark:bg-navy-800/50 rounded-xl px-4 py-3">
            Preview: <strong>{rounds}</strong> rounds · <strong>{games}</strong> matches · one weekend per round.
          </p>
        </div>

        <div className="card p-6 space-y-4">
          <h2 className="font-display font-bold flex items-center gap-2"><CalendarDays size={18} className="text-royal-500" /> Weekend schedule</h2>
          <div>
            <label className="label">Match days</label>
            <div className="flex gap-2">
              {MATCH_DAYS.map(({ value, label }) => (
                <button type="button" key={value} onClick={() => toggleDay(value)}
                  className={`flex-1 py-2.5 rounded-xl text-sm font-bold transition ${form.matchDays.includes(value) ? 'bg-royal-600 text-white' : 'bg-navy-100 dark:bg-navy-800 hover:bg-navy-200 dark:hover:bg-navy-700'}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="label" htmlFor="hour">Match hour</label>
              <select id="hour" className="input" value={form.matchHour} onChange={(e) => set('matchHour', Number(e.target.value))}>
                {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="minute">Minute</label>
              <select id="minute" className="input" value={form.matchMinute} onChange={(e) => set('matchMinute', Number(e.target.value))}>
                <option value={0}>:00</option>
                <option value={30}>:30</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="tz">Time zone</label>
              <select id="tz" className="input" value={form.timezone} onChange={(e) => set('timezone', e.target.value)}>
                {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
              </select>
            </div>
          </div>
        </div>

        <div className="card p-6 space-y-4">
          <h2 className="font-display font-bold flex items-center gap-2"><Clock size={18} className="text-royal-500" /> Time control</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {TIME_CONTROLS.map((tc) => (
              <button type="button" key={tc.id} onClick={() => set('timeControl', tc.id)}
                className={`p-3 rounded-xl text-center transition ${form.timeControl === tc.id ? 'bg-royal-600 text-white' : 'bg-navy-100 dark:bg-navy-800 hover:bg-navy-200 dark:hover:bg-navy-700'}`}>
                <span className="block text-xs font-bold">{tc.label}</span>
                <span className="block text-sm font-extrabold tabular-nums">{tc.id === '0+0' ? '∞' : tc.id}</span>
              </button>
            ))}
          </div>
          <div>
            <label className="label" htmlFor="custom">Or custom (minutes+increment seconds, e.g. 20+5)</label>
            <input id="custom" className="input" placeholder="e.g. 20+5" pattern="\d+\+\d+"
              onChange={(e) => { if (/^\d+\+\d+$/.test(e.target.value)) set('timeControl', e.target.value); }} />
          </div>
        </div>

        <button type="submit" disabled={busy} className="btn-primary w-full py-3.5 text-base">
          {busy ? 'Creating…' : 'Create League'}
        </button>
      </form>
    </div>
  );
}
