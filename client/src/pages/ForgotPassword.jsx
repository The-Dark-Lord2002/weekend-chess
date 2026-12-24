import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { Mail, KeyRound } from 'lucide-react';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/auth/forgot-password', { email });
    } catch { /* server responds 200 regardless */ }
    setBusy(false);
    setSent(true);
  }

  return (
    <div className="max-w-md mx-auto px-4 py-16">
      <div className="card p-8 animate-fade-in">
        <span className="w-14 h-14 mx-auto rounded-2xl bg-royal-600 text-white flex items-center justify-center"><KeyRound size={26} /></span>
        <h1 className="font-display text-2xl font-bold mt-4 text-center">Reset your password</h1>

        {sent ? (
          <div className="mt-6 text-center space-y-3">
            <p className="text-sm text-navy-500 dark:text-navy-400">
              If an account exists for <strong>{email}</strong>, a reset link is on its way.
              The link expires in 1 hour.
            </p>
            <p className="text-xs text-navy-400">
              Running locally without email (SMTP) configured? Check the server console —
              the reset link is printed there.
            </p>
            <Link to="/login" className="btn-primary w-full py-3 inline-flex">Back to sign in</Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <div>
              <label className="label" htmlFor="email"><Mail size={12} className="inline mr-1" />Email</label>
              <input id="email" type="email" required className="input" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <button type="submit" disabled={busy} className="btn-primary w-full py-3">
              {busy ? 'Sending…' : 'Send reset link'}
            </button>
            <p className="text-center text-sm">
              <Link to="/login" className="font-bold text-royal-600 dark:text-royal-300 hover:underline">Back to sign in</Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
