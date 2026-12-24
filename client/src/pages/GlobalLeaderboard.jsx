import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { Avatar, RankBadge, LoadingCard, EmptyState } from '../components/ui/index.jsx';
import { Trophy, Medal } from 'lucide-react';

export default function GlobalLeaderboard() {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    api.get('/users/leaderboard').then(({ data }) => setRows(data.leaderboard)).catch(() => setRows([]));
  }, []);

  if (!rows) return <div className="max-w-4xl mx-auto px-4 py-10"><LoadingCard label="Loading leaderboard…" /></div>;

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 animate-fade-in">
      <div className="text-center mb-8">
        <span className="w-14 h-14 mx-auto rounded-2xl bg-amber-100 dark:bg-amber-500/20 text-amber-600 flex items-center justify-center"><Trophy size={28} /></span>
        <h1 className="font-display text-3xl font-bold mt-3">Global Leaderboard</h1>
        <p className="text-navy-500 dark:text-navy-400 mt-1">The highest-rated players across all leagues.</p>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={Medal} title="No rated games yet" subtitle="Play league matches to appear on the board." />
      ) : (
        <div className="card p-2 sm:p-5 overflow-x-auto thin-scroll">
          <table className="w-full text-sm min-w-[540px]">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-navy-400 border-b border-navy-100 dark:border-navy-800">
                <th className="py-2.5 pl-3 pr-2 w-12">#</th>
                <th className="py-2.5 px-2">Player</th>
                <th className="py-2.5 px-2 text-center">Rating</th>
                <th className="py-2.5 px-2 text-center">Peak</th>
                <th className="py-2.5 px-2 text-center">Games</th>
                <th className="py-2.5 px-2 text-center">W/D/L</th>
                <th className="py-2.5 px-2 text-center">Win %</th>
                <th className="py-2.5 px-2 text-center"><Trophy size={13} className="inline" /></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.userId} className="border-b border-navy-50 dark:border-navy-800/50 hover:bg-navy-50/70 dark:hover:bg-navy-800/40 transition">
                  <td className="py-2.5 pl-3 pr-2"><RankBadge rank={i + 1} /></td>
                  <td className="py-2.5 px-2">
                    <Link to={`/u/${r.username}`} className="flex items-center gap-2.5 font-semibold hover:text-royal-600">
                      <Avatar username={r.username} size="sm" /> {r.username}
                    </Link>
                  </td>
                  <td className="py-2.5 px-2 text-center font-display font-extrabold text-royal-600 dark:text-royal-300">{r.rating}</td>
                  <td className="py-2.5 px-2 text-center tabular-nums text-navy-400">{r.peakRating}</td>
                  <td className="py-2.5 px-2 text-center tabular-nums">{r.totalGames}</td>
                  <td className="py-2.5 px-2 text-center tabular-nums text-xs">{r.wins}/{r.draws}/{r.losses}</td>
                  <td className="py-2.5 px-2 text-center tabular-nums">{Math.round((r.winRate || 0) * 100)}%</td>
                  <td className="py-2.5 px-2 text-center tabular-nums">{r.championships || 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
