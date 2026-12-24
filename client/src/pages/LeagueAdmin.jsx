import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LeagueShell, FixtureRow } from './LeaguePage.jsx';
import api, { apiError } from '../services/api';
import { Avatar, LoadingCard } from '../components/ui/index.jsx';
import { Settings, UserMinus, Flag, CalendarClock, Mail, Play, StopCircle, Users } from 'lucide-react';
import clsx from 'clsx';

export default function LeagueAdmin() {
  return (
    <LeagueShell>
      {(data) => data.myRole === 'ADMIN'
        ? <AdminInner data={data} />
        : <div className="card p-10 text-center"><p className="font-display font-bold">Admins only</p><p className="text-sm text-navy-400 mt-1">You need league admin rights to open this panel.</p></div>}
    </LeagueShell>
  );
}

function AdminInner({ data }) {
  const { league, players, currentSeason, upcoming } = data;
  const [tab, setTab] = useState('season');
  const [schedule, setSchedule] = useState(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    api.get(`/leagues/${league.id}/standings`).then(({ data: d }) => setSchedule(d)).catch(() => setSchedule({ matches: [] }));
  }, [league.id]);

  async function act(fn, okMsg) {
    setBusy(true); setMsg('');
    try {
      await fn();
      setMsg(okMsg);
      navigate(0);
    } catch (e) {
      setMsg(apiError(e));
      setBusy(false);
    }
  }

  const tabs = [
    { id: 'season', icon: Settings, label: 'Season' },
    { id: 'matches', icon: Flag, label: 'Matches' },
    { id: 'players', icon: Users, label: 'Players' },
    { id: 'invites', icon: Mail, label: 'Invitations' },
  ];

  return (
    <div className="space-y-4">
      <div className="flex gap-1 overflow-x-auto thin-scroll">
        {tabs.map(({ id, icon: Icon, label }) => (
          <button key={id} onClick={() => setTab(id)}
            className={clsx('flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold whitespace-nowrap transition',
              tab === id ? 'bg-royal-600 text-white' : 'bg-navy-100 dark:bg-navy-800 hover:bg-navy-200 dark:hover:bg-navy-700')}>
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {msg && <div className="rounded-xl bg-royal-50 dark:bg-royal-900/30 text-royal-700 dark:text-royal-300 text-sm px-4 py-3">{msg}</div>}

      {tab === 'season' && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="card p-6 space-y-4">
            <h3 className="font-display font-bold">Season control</h3>
            <p className="text-sm text-navy-500 dark:text-navy-400">
              {currentSeason
                ? `Season ${currentSeason.number} is active with ${schedule?.matches?.length || 0} scheduled matches.`
                : `No active season. ${players.length} players are ready.`}
            </p>
            {!currentSeason && (
              <button disabled={busy || players.length < 2} onClick={() => act(() => api.post(`/leagues/${league.id}/season`, {}), 'Season started')}
                className="btn-primary px-5 py-2.5 w-full"><Play size={16} /> Start new season</button>
            )}
            {currentSeason && (
              <button disabled={busy} onClick={() => { if (window.confirm('End the season? Unplayed matches will be forfeited and final standings saved.')) act(() => api.post(`/leagues/${league.id}/season/complete`), 'Season completed'); }}
                className="btn-danger px-5 py-2.5 w-full"><StopCircle size={16} /> End season &amp; crown champion</button>
            )}
          </div>
          <div className="card p-6 space-y-4">
            <h3 className="font-display font-bold">League settings</h3>
            <SettingsForm league={league} onSaved={() => navigate(0)} />
          </div>
        </div>
      )}

      {tab === 'matches' && (
        <div className="card p-6 space-y-3">
          <h3 className="font-display font-bold">Match management</h3>
          {!schedule && <LoadingCard />}
          {(schedule?.matches || []).filter((m) => m.status !== 'COMPLETED').map((m) => (
            <AdminMatchRow key={m.id} match={m} players={players} busy={busy} act={act} />
          ))}
          {(schedule?.matches || []).every((m) => m.status === 'COMPLETED') && (
            <p className="text-sm text-navy-400 text-center py-4">No open matches.</p>
          )}
        </div>
      )}

      {tab === 'players' && (
        <div className="card p-6 space-y-3">
          <h3 className="font-display font-bold">Player management</h3>
          {!currentSeason && <p className="text-xs text-navy-400">Players can be removed only before a season starts.</p>}
          {players.map((p) => (
            <div key={p.id} className="flex items-center gap-3 rounded-xl p-2 hover:bg-navy-50 dark:hover:bg-navy-800/50">
              <Avatar username={p.username} size="md" online={p.isOnline} />
              <div className="flex-1 min-w-0">
                <p className="font-bold text-sm truncate">{p.username}</p>
                <p className="text-xs text-navy-400">{p.rating} · joined {new Date(p.joinedAt).toLocaleDateString()}</p>
              </div>
              {p.role === 'ADMIN'
                ? <span className="badge bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">Admin</span>
                : !currentSeason && (
                  <button disabled={busy} onClick={() => { if (window.confirm(`Remove ${p.username} from the league?`)) act(() => api.delete(`/leagues/${league.id}/members/${p.id}`), 'Player removed'); }}
                    className="btn-danger px-3 py-1.5 text-xs"><UserMinus size={13} /> Remove</button>
                )}
            </div>
          ))}
        </div>
      )}

      {tab === 'invites' && (
        <InvitePanel league={league} />
      )}
    </div>
  );
}

function AdminMatchRow({ match, players, busy, act }) {
  const [dt, setDt] = useState('');
  const white = players.find((p) => p.id === match.whiteId);
  const black = players.find((p) => p.id === match.blackId);
  const local = new Date(match.scheduledAt);
  const localValue = `${local.getFullYear()}-${String(local.getMonth() + 1).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}T${String(local.getHours()).padStart(2, '0')}:${String(local.getMinutes()).padStart(2, '0')}`;

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-navy-100 dark:border-navy-800 p-3 text-sm">
      <span className="font-bold text-navy-400 w-9">R{match.roundNumber}</span>
      <span className="font-semibold">{white?.username} <span className="text-navy-400">vs</span> {black?.username}</span>
      <span className="badge bg-navy-100 dark:bg-navy-800 capitalize">{match.status.toLowerCase().replace('_', ' ')}</span>
      <div className="ml-auto flex flex-wrap items-center gap-2">
        {match.status === 'SCHEDULED' && (
          <>
            <input type="datetime-local" defaultValue={localValue} onChange={(e) => setDt(e.target.value)} className="input !w-auto text-xs py-1.5" />
            <button disabled={busy || !dt} onClick={() => act(() => api.post(`/matches/${match.id}/admin-reschedule`, { scheduledAt: new Date(dt).toISOString() }), 'Match rescheduled')}
              className="btn-secondary px-3 py-1.5 text-xs"><CalendarClock size={13} /> Move</button>
            <button disabled={busy} onClick={() => { if (window.confirm('Forfeit this match? Pick the winner in the next step.')) {
              const winner = window.prompt(`Winner? Enter "${white?.username}", "${black?.username}" or leave empty for double forfeit.`) || '';
              const winnerId = winner.trim().toLowerCase() === white?.username.toLowerCase() ? white.id : winner.trim().toLowerCase() === black?.username.toLowerCase() ? black.id : null;
              act(() => api.post(`/matches/${match.id}/admin-forfeit`, { winnerId }), 'Forfeit recorded');
            } }} className="btn-danger px-3 py-1.5 text-xs"><Flag size={13} /> Forfeit</button>
          </>
        )}
        {match.status === 'IN_PROGRESS' && (
          <button disabled={busy} onClick={() => { if (window.confirm('Force-finish this live game? Admin forfeit.')) act(() => api.post(`/matches/${match.id}/admin-forfeit`, { winnerId: null }), 'Game ended'); }}
            className="btn-danger px-3 py-1.5 text-xs"><Flag size={13} /> Force end</button>
        )}
      </div>
    </div>
  );
}

function InvitePanel({ league }) {
  const [email, setEmail] = useState('');
  const [inviteLink, setInviteLink] = useState(null);
  const [invitations, setInvitations] = useState([]);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = () => api.get(`/leagues/${league.id}/invitations`).then(({ data }) => setInvitations(data.invitations)).catch(() => {});
  useEffect(() => { load(); }, [league.id]);

  async function invite(e) {
    e.preventDefault();
    setBusy(true); setMsg('');
    try {
      const { data } = await api.post(`/leagues/${league.id}/invite`, { email });
      setInviteLink(`${location.origin}/join/${data.invitation.code}`);
      setMsg(`Invitation created for ${email}.`);
      setEmail('');
      load();
    } catch (err) {
      setMsg(apiError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid md:grid-cols-2 gap-4">
      <div className="card p-6 space-y-4">
        <h3 className="font-display font-bold">Invite a player</h3>
        <form onSubmit={invite} className="space-y-3">
          <input type="email" required placeholder="friend@example.com" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button disabled={busy} className="btn-primary w-full py-2.5"><Mail size={16} /> {busy ? 'Sending…' : 'Create invitation'}</button>
        </form>
        {msg && <p className="text-xs text-navy-500 dark:text-navy-400">{msg}</p>}
        {inviteLink && (
          <div className="rounded-xl bg-royal-50 dark:bg-royal-900/30 p-3 text-xs break-all">
            <p className="font-bold mb-1">Share this link:</p>
            <span className="font-mono text-royal-700 dark:text-royal-300">{inviteLink}</span>
            <button onClick={() => navigator.clipboard?.writeText(inviteLink)} className="btn-ghost mt-2 text-xs">Copy link</button>
          </div>
        )}
        <div className="rounded-xl bg-navy-50 dark:bg-navy-800/50 p-3 text-xs text-navy-500 dark:text-navy-400">
          Or share the league code directly: <span className="font-mono font-bold text-royal-600 dark:text-royal-300">{league.joinCode}</span>
        </div>
      </div>
      <div className="card p-6">
        <h3 className="font-display font-bold mb-3">Pending invitations</h3>
        <div className="space-y-2">
          {invitations.filter((i) => !i.acceptedAt).map((i) => (
            <div key={i.id} className="flex items-center justify-between text-sm rounded-xl p-2 bg-navy-50 dark:bg-navy-800/50">
              <span className="truncate">{i.email}</span>
              <a href={`/join/${i.code}`} className="badge bg-royal-100 text-royal-700 dark:bg-royal-900/50 dark:text-royal-300 font-mono">{i.code}</a>
            </div>
          ))}
          {invitations.filter((i) => !i.acceptedAt).length === 0 && <p className="text-sm text-navy-400">No pending invitations.</p>}
        </div>
      </div>
    </div>
  );
}

function SettingsForm({ league, onSaved }) {
  const [form, setForm] = useState({
    name: league.name, description: league.description || '',
    maxPlayers: league.maxPlayers, timeControl: league.timeControl,
    matchDays: league.matchDays, matchHour: league.matchHour, matchMinute: league.matchMinute,
    format: league.format, timezone: league.timezone,
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function save(e) {
    e.preventDefault();
    setBusy(true); setMsg('');
    try {
      await api.patch(`/leagues/${league.id}`, { ...form, maxPlayers: Number(form.maxPlayers), matchHour: Number(form.matchHour), matchMinute: Number(form.matchMinute) });
      setMsg('Settings saved ✓');
      onSaved();
    } catch (err) {
      setMsg(apiError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-3">
      <div>
        <label className="label">Name</label>
        <input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} required minLength={3} />
      </div>
      <div>
        <label className="label">Description</label>
        <textarea className="input resize-none" rows={2} value={form.description} onChange={(e) => set('description', e.target.value)} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Max players</label>
          <select className="input" value={form.maxPlayers} onChange={(e) => set('maxPlayers', e.target.value)}>
            {[4, 6, 8, 10, 12, 14, 16].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Time control</label>
          <input className="input" pattern="\d+\+\d+" value={form.timeControl} onChange={(e) => set('timeControl', e.target.value)} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Match hour</label>
          <select className="input" value={form.matchHour} onChange={(e) => set('matchHour', e.target.value)}>
            {Array.from({ length: 24 }, (_, h) => <option key={h} value={h}>{String(h).padStart(2, '0')}:00</option>)}
          </select>
        </div>
        <div>
          <label className="label">Format</label>
          <select className="input" value={form.format} onChange={(e) => set('format', e.target.value)}>
            <option value="SINGLE">Single round-robin</option>
            <option value="DOUBLE">Double round-robin</option>
          </select>
        </div>
      </div>
      <button disabled={busy} className="btn-primary w-full py-2.5">{busy ? 'Saving…' : 'Save settings'}</button>
      {msg && <p className="text-xs text-navy-500 dark:text-navy-400">{msg}</p>}
    </form>
  );
}
