import { Link } from 'react-router-dom';
import { Avatar, RankBadge, FormDots } from '../ui/index.jsx';
import { Crown } from 'lucide-react';

export function StandingsTable({ standings, compact }) {
  if (!standings?.length) {
    return <p className="text-sm text-navy-400 p-6 text-center">No standings yet — play some matches!</p>;
  }
  const cols = compact
    ? ''
    : ['Games', 'W', 'D', 'L', 'Points', 'Win %', 'Rating', 'Form'];
  return (
    <div className="overflow-x-auto thin-scroll">
      <table className="w-full text-sm min-w-[560px]">
        <thead>
          <tr className="text-left text-xs uppercase tracking-wide text-navy-400 border-b border-navy-100 dark:border-navy-800">
            <th className="py-2.5 pl-3 pr-2 w-12">#</th>
            <th className="py-2.5 px-2">Player</th>
            {!compact && cols.map((c) => <th key={c} className="py-2.5 px-2 text-center">{c}</th>)}
            {compact && <th className="py-2.5 px-2 text-center">Points</th>}
          </tr>
        </thead>
        <tbody>
          {standings.map((r) => (
            <tr key={r.userId} className="border-b border-navy-50 dark:border-navy-800/50 hover:bg-navy-50/70 dark:hover:bg-navy-800/40 transition">
              <td className="py-2.5 pl-3 pr-2"><RankBadge rank={r.rank} /></td>
              <td className="py-2.5 px-2">
                <Link to={`/u/${r.username}`} className="flex items-center gap-2.5 font-semibold hover:text-royal-600">
                  <Avatar username={r.username} size="sm" />
                  {r.rank === 1 && <Crown size={13} className="text-amber-500" />}
                  {r.username}
                </Link>
              </td>
              {!compact && (
                <>
                  <td className="py-2.5 px-2 text-center tabular-nums">{r.played}</td>
                  <td className="py-2.5 px-2 text-center tabular-nums text-emerald-600 dark:text-emerald-400">{r.wins}</td>
                  <td className="py-2.5 px-2 text-center tabular-nums">{r.draws}</td>
                  <td className="py-2.5 px-2 text-center tabular-nums text-red-500">{r.losses}</td>
                  <td className="py-2.5 px-2 text-center tabular-nums font-extrabold">{r.points}</td>
                  <td className="py-2.5 px-2 text-center tabular-nums">{Math.round((r.winRate || 0) * 100)}%</td>
                  <td className="py-2.5 px-2 text-center tabular-nums text-royal-600 dark:text-royal-300 font-bold">{r.rating}</td>
                  <td className="py-2.5 px-2 text-center"><FormDots form={r.form} /></td>
                </>
              )}
              {compact && <td className="py-2.5 px-2 text-center font-extrabold">{r.points}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
