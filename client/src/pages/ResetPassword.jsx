import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { Lock } from 'lucide-react';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await api.post('/auth/reset-password', { token, password });
      navigate('/login', { state: { msg: 'Password updated — sign in with your new password.' } });
    } catch (err) {
      setError(err?.response?.data?.error || 'Reset failed — the link may have expired.');
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="card p-8 text-center">
          <h1 className="font-display text-xl font-bold">Invalid reset link</h1>
          <p className="text-sm text-navy-500 dark:text-navy-400 mt-2">Request a new one below.</p>
          <Link to="/forgot-password" className="btn-primary mt-6 inline-flex px-5 py-2.5">Request new link</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="card p-8 animate-fade-in">
        <span className="w-14 h-14 mx-auto rounded-2xl bg-royal-600 text-white flex items-center justify-center"><Lock size={26} /></span>
        <h1 className="font-display text-2xl font-bold mt-4 text-center">Choose a new password</h1>
        {error && <div className="mt-4 rounded-xl bg-red-50 dark:bg-red-500/10 text-red-600 text-sm px-4 py-3">{error}</div>}
        <form onSubmit={onSubmit} className="mt-6 space-y-4">
          <div>
            <label className="label" htmlFor="password">New password</label>
            <input id="password" type="password" required minLength={8} className="input" placeholder="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <button type="submit" disabled={busy} className="btn-primary w-full py-3">
            {busy ? 'Saving…' : 'Update password'}
          </button>
        </form>
      </div>
    </div>
  );
}
