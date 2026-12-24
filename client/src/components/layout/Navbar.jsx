import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useTheme } from '../../context/ThemeContext.jsx';
import { useNotifications } from '../../context/NotificationContext.jsx';
import { Avatar } from '../ui/index.jsx';
import { Crown, LogOut, Moon, Sun, Bell, Menu, X, Swords } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import clsx from 'clsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { dark, toggle } = useTheme();
  const { unread } = useNotifications();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const bellRef = useRef(null);

  useEffect(() => {
    const close = (e) => { if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const linkCls = ({ isActive }) =>
    clsx('px-3 py-2 rounded-lg text-sm font-semibold transition',
      isActive ? 'bg-royal-50 dark:bg-royal-900/40 text-royal-600 dark:text-royal-300'
        : 'text-navy-600 dark:text-navy-300 hover:text-navy-900 dark:hover:text-white');

  return (
    <header className="sticky top-0 z-40 backdrop-blur-md bg-white/85 dark:bg-navy-950/85 border-b border-navy-100 dark:border-navy-800">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center gap-2">
        <Link to="/" className="flex items-center gap-2 font-display font-extrabold text-lg text-royal-600 dark:text-royal-300">
          <span className="w-8 h-8 rounded-xl bg-royal-600 text-white flex items-center justify-center"><Crown size={18} /></span>
          <span className="hidden sm:inline">Weekend Chess League</span>
          <span className="sm:hidden">WCL</span>
        </Link>

        <nav className="hidden md:flex items-center gap-1 ml-6">
          <NavLink to="/dashboard" className={linkCls}>Dashboard</NavLink>
          <NavLink to="/leaderboard" className={linkCls}>Leaderboard</NavLink>
          {user && <NavLink to="/join" className={linkCls}>Join League</NavLink>}
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <button onClick={toggle} className="p-2 rounded-lg text-navy-500 hover:bg-navy-100 dark:hover:bg-navy-800" aria-label="Toggle dark mode">
            {dark ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {user ? (
            <>
              <div className="relative" ref={bellRef}>
                <button onClick={() => setBellOpen((o) => !o)} className="p-2 rounded-lg text-navy-500 hover:bg-navy-100 dark:hover:bg-navy-800 relative" aria-label="Notifications">
                  <Bell size={18} />
                  {unread > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center">{unread}</span>
                  )}
                </button>
                {bellOpen && <NotificationDropdown onOpen={() => setBellOpen(false)} />}
              </div>

              <Link to={`/u/${user.username}`} className="hidden sm:flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-navy-100 dark:hover:bg-navy-800">
                <Avatar username={user.username} size="sm" online />
                <span className="text-sm font-semibold">{user.username}</span>
              </Link>

              <button
                onClick={async () => { await logout(); navigate('/'); }}
                className="hidden sm:inline-flex p-2 rounded-lg text-navy-500 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10"
                aria-label="Log out"
              >
                <LogOut size={18} />
              </button>
            </>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <Link to="/login" className="btn-ghost text-sm px-3 py-2">Sign in</Link>
              <Link to="/register" className="btn-primary text-sm px-4 py-2">Get started</Link>
            </div>
          )}

          <button className="md:hidden p-2 rounded-lg hover:bg-navy-100 dark:hover:bg-navy-800" onClick={() => setMenuOpen((o) => !o)} aria-label="Menu">
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-navy-100 dark:border-navy-800 bg-white dark:bg-navy-950 px-4 py-3 flex flex-col gap-1 animate-fade-in">
          {user ? (
            <>
              <NavLink to="/dashboard" className={linkCls} onClick={() => setMenuOpen(false)}>Dashboard</NavLink>
              <NavLink to="/leaderboard" className={linkCls} onClick={() => setMenuOpen(false)}>Leaderboard</NavLink>
              <NavLink to="/join" className={linkCls} onClick={() => setMenuOpen(false)}>Join League</NavLink>
              <NavLink to={`/u/${user.username}`} className={linkCls} onClick={() => setMenuOpen(false)}>My Profile</NavLink>
              <button onClick={async () => { await logout(); navigate('/'); }} className="px-3 py-2 rounded-lg text-sm font-semibold text-red-500 text-left">Log out</button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={linkCls} onClick={() => setMenuOpen(false)}>Sign in</NavLink>
              <NavLink to="/register" className={linkCls} onClick={() => setMenuOpen(false)}>Get started</NavLink>
              <NavLink to="/leaderboard" className={linkCls} onClick={() => setMenuOpen(false)}>Leaderboard</NavLink>
            </>
          )}
        </div>
      )}
    </header>
  );
}

function NotificationDropdown({ onOpen }) {
  const { notifications, markAllRead } = useNotifications();
  return (
    <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] card shadow-card-hover overflow-hidden animate-fade-in">
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-navy-100 dark:border-navy-800">
        <span className="text-sm font-bold">Notifications</span>
        <button onClick={markAllRead} className="text-xs font-semibold text-royal-600 dark:text-royal-300 hover:underline">Mark all read</button>
      </div>
      <div className="max-h-96 overflow-y-auto thin-scroll">
        {notifications.length === 0 && (
          <p className="px-4 py-8 text-center text-sm text-navy-400">
            <Swords size={20} className="mx-auto mb-2 opacity-50" />
            No notifications yet — invite friends to get started!
          </p>
        )}
        {notifications.map((n) => (
          <Link
            key={n.id}
            to={n.link || '/dashboard'}
            onClick={onOpen}
            className={clsx('block px-4 py-3 border-b border-navy-50 dark:border-navy-800/50 hover:bg-navy-50 dark:hover:bg-navy-800/50',
              !n.read && 'bg-royal-50/60 dark:bg-royal-900/20')}
          >
            <p className="text-sm font-semibold flex items-center gap-2">
              {!n.read && <span className="w-1.5 h-1.5 rounded-full bg-royal-500" />}
              {n.title}
            </p>
            <p className="text-xs text-navy-500 dark:text-navy-400 mt-0.5 line-clamp-2">{n.body}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
