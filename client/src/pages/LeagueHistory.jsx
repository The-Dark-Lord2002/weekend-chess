import { useEffect, useState } from 'react';
import { LeagueShell, ResultRow } from './LeaguePage.jsx';
import api from '../services/api';
import { LoadingCard } from '../components/ui/index.jsx';
import { History } from 'lucide-react';

export default function LeagueHistory() {
  return (
    <LeagueShell>
      {(data) => <HistoryInner leagueId={data.league.id} players={data.players} />}
    </LeagueShell>
  );
}

function HistoryInner({ leagueId, players }) {
  const [seasons, setSeasons] = useState(null);
  useEffect(() => {
    api.get(`/leagues/${leagueId}/seasons/history`).then(({ data }) => setSeasons(data.seasons)).catch(() => setSeasons([]));
  }, [leagueId]);

  if (!seasons) return <LoadingCard label="Loading history…" />;

  return (
    <div className="space-y-6">
      {seasons.length === 0 && (
        <div className="card p-10 text-center">
          <History size={32} className="mx-auto text-navy-300 dark:text-navy-600" />
          <p className="font-display font-bold mt-3">No seasons yet</p>
          <p className="text-sm text-navy-400 mt-1">Start a season to see completed games and final standings here.</p>
        </div>
      )}
      {seasons.map(({ season, matches }) => (
        <section key={season.id} className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-bold">Season {season.number}</h2>
            <span className={`badge ${season.status === 'COMPLETED' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300' : 'bg-navy-100 text-navy-500 dark:bg-navy-800 dark:text-navy-400'}`}>
              {season.status === 'COMPLETED' ? 'Completed' : season.status === 'ACTIVE' ? 'In progress' : season.status.toLowerCase()}
            </span>
          </div>
          <div className="space-y-1">
            {matches.map((m) => <ResultRow key={m.id} match={m} players={players} />)}
            {matches.length === 0 && <p className="text-sm text-navy-400 py-3 text-center">No matches in this season.</p>}
          </div>
        </section>
      ))}
    </div>
  );
}
