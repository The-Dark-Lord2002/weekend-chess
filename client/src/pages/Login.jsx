import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Crown, Mail, Lock } from 'lucide-react';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      await login(email, password);
      navigate(location.state?.from || '/dashboard');
    } catch (err) {
      setError(err?.response?.data?.error || 'Login failed — check your credentials.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="card p-8 animate-fade-in">
        <div className="text-center mb-8">
          <span className="w-14 h-14 mx-auto rounded-2xl bg-royal-600 text-white flex items-center justify-center"><Crown size={26} /></span>
          <h1 className="font-display text-2xl font-bold mt-4">Welcome back</h1>
          <p className="text-sm text-navy-500 dark:text-navy-400 mt-1">Sign in to continue your season.</p>
        </div>

        {error && <div className="mb-4 rounded-xl bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 text-sm px-4 py-3">{error}</div>}

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="label" htmlFor="email"><Mail size={12} className="inline mr-1" />Email</label>
            <input id="email" type="email" required className="input" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="label" htmlFor="password"><Lock size={12} className="inline mr-1" />Password</label>
              <Link to="/forgot-password" className="text-xs font-semibold text-royal-600 dark:text-royal-300 mb-1.5 hover:underline">Forgot?</Link>
            </div>
            <input id="password" type="password" required className="input" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <button type="submit" disabled={busy} className="btn-primary w-full py-3">
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="text-center text-sm text-navy-500 dark:text-navy-400 mt-6">
          New here? <Link to="/register" className="font-bold text-royal-600 dark:text-royal-300 hover:underline">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
