import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import { Users, LogIn, Copy, Check } from 'lucide-react';

export default function JoinLeague() {
  const { code: urlCode } = useParams();
  const navigate = useNavigate();
  const [code, setCode] = useState(urlCode || '');
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (urlCode) void lookup(urlCode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlCode]);

  async function lookup(c) {
    const clean = String(c || '').trim().toUpperCase();
    if (clean.length < 4) return;
    setError(''); setPreview(null);
    try {
      const { data } = await api.get(`/leagues/code/${clean}`);
      setPreview(data);
    } catch (err) {
      setError(err?.response?.data?.error || 'League not found for this code.');
    }
  }

  async function join() {
    setBusy(true); setError('');
    try {
      await api.post('/leagues/join', { code: (preview?.league?.joinCode || code).toUpperCase() });
      navigate(`/league/${preview.league.id}`);
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not join the league.');
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16 animate-fade-in">
      <div className="card p-8">
        <span className="w-14 h-14 mx-auto rounded-2xl bg-royal-600 text-white flex items-center justify-center"><LogIn size={26} /></span>
        <h1 className="font-display text-2xl font-bold mt-4 text-center">Join a League</h1>
        <p className="text-sm text-navy-500 dark:text-navy-400 mt-1 text-center">Paste the invitation code your friend shared.</p>

        {error && <div className="mt-4 rounded-xl bg-red-50 dark:bg-red-500/10 text-red-600 text-sm px-4 py-3">{error}</div>}

        <div className="mt-6 space-y-4">
          <div className="flex gap-2">
            <input
              className="input text-center font-mono text-lg font-bold uppercase tracking-[0.3em]"
              placeholder="XXXXXXXX"
              maxLength={10}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => e.key === 'Enter' && lookup(code)}
            />
            <button onClick={() => lookup(code)} className="btn-secondary px-4 shrink-0">Look up</button>
          </div>

          {preview && (
            <div className="rounded-xl border border-royal-200 dark:border-royal-800 bg-royal-50/60 dark:bg-royal-900/20 p-4 animate-fade-in">
              <p className="font-display font-bold text-lg">{preview.league.name}</p>
              {preview.league.description && <p className="text-xs text-navy-500 dark:text-navy-400 mt-1">{preview.league.description}</p>}
              <p className="text-xs text-navy-500 dark:text-navy-400 mt-2 flex items-center gap-1.5">
                <Users size={13} /> {preview.memberCount}/{preview.league.maxPlayers} players · {preview.league.timeControl} · {preview.league.format === 'DOUBLE' ? 'double' : 'single'} round-robin
              </p>
              <div className="mt-3 flex items-center gap-2">
                <button onClick={join} disabled={busy || preview.alreadyMember} className="btn-primary flex-1 py-2.5 text-sm">
                  {preview.alreadyMember ? 'Already a member' : busy ? 'Joining…' : 'Join league'}
                </button>
                <button
                  onClick={() => { navigator.clipboard?.writeText(`${location.origin}/join/${preview.league.joinCode}`); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
                  className="btn-secondary px-3 py-2.5"
                  title="Copy invite link"
                >
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
