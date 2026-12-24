import { NavLink } from 'react-router-dom';
import clsx from 'clsx';
import { LayoutDashboard, Trophy, CalendarDays, Settings, History } from 'lucide-react';

export function LeagueNav({ leagueId, isAdmin }) {
  const tabs = [
    { to: `/league/${leagueId}`, end: true, icon: LayoutDashboard, label: 'Overview' },
    { to: `/league/${leagueId}/standings`, icon: Trophy, label: 'Standings' },
    { to: `/league/${leagueId}/schedule`, icon: CalendarDays, label: 'Schedule' },
    { to: `/league/${leagueId}/history`, icon: History, label: 'History' },
  ];
  if (isAdmin) tabs.push({ to: `/league/${leagueId}/admin`, icon: Settings, label: 'Admin' });

  return (
    <div className="flex gap-1 overflow-x-auto thin-scroll -mx-1 px-1">
      {tabs.map(({ to, icon: Icon, label, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => clsx(
            'flex items-center gap-2 whitespace-nowrap px-4 py-2 rounded-xl text-sm font-semibold transition',
            isActive ? 'bg-royal-600 text-white' : 'bg-navy-100 dark:bg-navy-800 text-navy-600 dark:text-navy-300 hover:bg-navy-200 dark:hover:bg-navy-700',
          )}
        >
          <Icon size={15} /> {label}
        </NavLink>
      ))}
    </div>
  );
}
