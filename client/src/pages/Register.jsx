import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Crown, Mail, Lock, User } from 'lucide-react';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', username: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await register(form);
      navigate('/dashboard');
    } catch (err) {
      setError(err?.response?.data?.error || 'Registration failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="card p-8 animate-fade-in">
        <div className="text-center mb-8">
          <span className="w-14 h-14 mx-auto rounded-2xl bg-royal-600 text-white flex items-center justify-center"><Crown size={26} /></span>
          <h1 className="font-display text-2xl font-bold mt-4">Create your account</h1>
          <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">One account — all your leagues.</p>
        </div>

        {error && <div className="mb-4 rounded-xl bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 text-sm px-4 py-3">{error}</div>}

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="label" htmlFor="username"><User size={12} className="inline mr-1" />Username</label>
            <input id="username" required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" className="input" placeholder="knightrider" value={form.username} onChange={set('username')} />
            <p className="text-xs text-navy-400 mt-1">3–24 characters: letters, numbers, underscore.</p>
          </div>
          <div>
            <label className="label" htmlFor="email"><Mail size={12} className="inline mr-1" />Email</label>
            <input id="email" type="email" required className="input" placeholder="you@example.com" value={form.email} onChange={set('email')} />
          </div>
          <div>
            <label className="label" htmlFor="password"><Lock size={12} className="inline mr-1" />Password</label>
            <input id="password" type="password" required minLength={8} className="input" placeholder="At least 8 characters" value={form.password} onChange={set('password')} />
          </div>
          <button type="submit" disabled={busy} className="btn-primary w-full py-3">
            {busy ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="text-center text-sm text-navy-500 dark:text-navy-400 mt-6">
          Already have an account? <Link to="/login" className="font-bold text-royal-600 dark:text-royal-300 hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
