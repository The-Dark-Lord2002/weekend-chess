// Reusable presentational components.

import { Crown } from 'lucide-react';
import clsx from 'clsx';

/** Deterministic pastel avatar from a username — custom player avatars. */
export function Avatar({ username, size = 'md', online, className }) {
  const sizes = { sm: 'w-7 h-7 text-xs', md: 'w-9 h-9 text-sm', lg: 'w-16 h-16 text-xl', xl: 'w-24 h-24 text-3xl' };
  const hue = [...(username || '?')].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  const initials = (username || '?').slice(0, 2).toUpperCase();
  return (
    <span className={clsx('relative inline-flex shrink-0', className)}>
      <span
        className={clsx('inline-flex items-center justify-center rounded-full font-bold text-white select-none', sizes[size])}
        style={{ background: `linear-gradient(135deg, hsl(${hue} 65% 52%), hsl(${(hue + 48) % 360} 70% 42%))` }}
        aria-hidden="true"
      >
        {initials}
      </span>
      {online !== undefined && (
        <span
          className={clsx(
            'absolute bottom-0 right-0 block rounded-full ring-2 ring-white dark:ring-navy-900',
            size === 'sm' ? 'w-2 h-2' : 'w-2.5 h-2.5',
            online ? 'bg-emerald-500 animate-pulse-dot' : 'bg-navy-300 dark:bg-navy-600',
          )}
          title={online ? 'Online' : 'Offline'}
        />
      )}
      <span className="sr-only">{username}</span>
    </span>
  );
}

export function Spinner({ className }) {
  return <span className={clsx('inline-block animate-spin rounded-full border-2 border-current border-t-transparent w-4 h-4', className)} role="status" aria-label="Loading" />;
}

export function LoadingCard({ label = 'Loading…' }) {
  return (
    <div className="card p-6 flex items-center gap-3 text-navy-500">
      <Spinner /> <span className="text-sm">{label}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, subtitle, children }) {
  return (
    <div className="card p-10 text-center flex flex-col items-center gap-3">
      {Icon && <span className="w-14 h-14 rounded-2xl bg-royal-50 dark:bg-royal-900/30 text-royal-500 flex items-center justify-center"><Icon size={28} /></span>}
      <h3 className="font-display font-bold text-lg">{title}</h3>
      {subtitle && <p className="text-sm text-navy-500 dark:text-navy-400 max-w-sm">{subtitle}</p>}
      {children}
    </div>
  );
}

const medalColors = {
  1: 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300',
  2: 'bg-slate-200 text-slate-600 dark:bg-slate-400/20 dark:text-slate-300',
  3: 'bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300',
};

export function RankBadge({ rank }) {
  if (rank <= 3) {
    return (
      <span className={clsx('badge w-7 justify-center', medalColors[rank])} aria-label={`Rank ${rank}`}>
        {rank === 1 ? <Crown size={14} /> : rank}
      </span>
    );
  }
  return <span className="badge bg-navy-100 dark:bg-navy-800 text-navy-600 dark:text-navy-300 w-7 justify-center">{rank}</span>;
}

export function FormDots({ form }) {
  const colors = { W: 'bg-emerald-500', D: 'bg-navy-300 dark:bg-navy-500', L: 'bg-red-400' };
  return (
    <span className="inline-flex gap-1" title="Recent form (newest first)">
      {(form || []).slice(0, 5).map((r, i) => (
        <span key={i} className={clsx('w-2 h-2 rounded-full', colors[r] || 'bg-navy-200')} />
      ))}
    </span>
  );
}

export function StatPill({ label, value, accent }) {
  return (
    <div className="card card-hover p-4 flex flex-col gap-1">
      <span className="text-xs font-semibold uppercase tracking-wide text-navy-400">{label}</span>
      <span className={clsx('font-display text-2xl font-bold', accent || 'text-royal-600 dark:text-royal-300')}>{value}</span>
    </div>
  );
}
