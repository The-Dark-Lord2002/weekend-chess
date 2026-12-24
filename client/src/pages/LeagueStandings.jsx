import { LeagueShell } from './LeaguePage.jsx';
import { StandingsTable } from '../components/board/StandingsTable.jsx';
import { Crown } from 'lucide-react';

export default function LeagueStandings() {
  return (
    <LeagueShell>
      {(data) => (
        <div className="space-y-4">
          {data.standings[0] && data.standings[0].played > 0 && (
            <div className="card p-6 bg-gradient-to-r from-amber-50 to-royal-50 dark:from-amber-500/10 dark:to-royal-900/20 flex items-center gap-4">
              <span className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-500/20 text-amber-600 flex items-center justify-center"><Crown size={24} /></span>
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400">Current leader</p>
                <p className="font-display text-xl font-bold">{data.standings[0].username} — {data.standings[0].points} pts</p>
              </div>
            </div>
          )}
          <section className="card p-5">
            <h2 className="font-display font-bold mb-1">Season {data.currentSeason?.number ?? '—'} Standings</h2>
            <p className="text-xs text-navy-400 mb-3">Tie-breaks: points → head-to-head → wins → Sonneborn-Berger</p>
            <StandingsTable standings={data.standings} />
          </section>
        </div>
      )}
    </LeagueShell>
  );
}
