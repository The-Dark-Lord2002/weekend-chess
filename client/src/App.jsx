import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { useAuth } from './context/AuthContext.jsx';

import Navbar from './components/layout/Navbar.jsx';
import ToastHost from './components/layout/ToastHost.jsx';

import Landing from './pages/Landing.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import Dashboard from './pages/Dashboard.jsx';
import LeaguePage from './pages/LeaguePage.jsx';
import LeagueStandings from './pages/LeagueStandings.jsx';
import LeagueSchedule from './pages/LeagueSchedule.jsx';
import LeagueAdmin from './pages/LeagueAdmin.jsx';
import LeagueHistory from './pages/LeagueHistory.jsx';
import GamePage from './pages/GamePage.jsx';
import GlobalLeaderboard from './pages/GlobalLeaderboard.jsx';
import CreateLeague from './pages/CreateLeague.jsx';
import JoinLeague from './pages/JoinLeague.jsx';
import Profile from './pages/Profile.jsx';
import NotFound from './pages/NotFound.jsx';

function RequireAuth({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <span className="inline-block animate-spin rounded-full border-4 border-royal-500 border-t-transparent w-10 h-10" />
      </div>
    );
  }
  return user ? children : <Navigate to="/login" replace state={{ from: location.pathname }} />;
}

export default function App() {
  const location = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <ToastHost />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/leaderboard" element={<GlobalLeaderboard />} />
          <Route path="/u/:username" element={<Profile />} />

          <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
          <Route path="/leagues/new" element={<RequireAuth><CreateLeague /></RequireAuth>} />
          <Route path="/join" element={<RequireAuth><JoinLeague /></RequireAuth>} />
          <Route path="/join/:code" element={<RequireAuth><JoinLeague /></RequireAuth>} />
          <Route path="/league/:leagueId" element={<RequireAuth><LeaguePage /></RequireAuth>} />
          <Route path="/league/:leagueId/standings" element={<RequireAuth><LeagueStandings /></RequireAuth>} />
          <Route path="/league/:leagueId/schedule" element={<RequireAuth><LeagueSchedule /></RequireAuth>} />
          <Route path="/league/:leagueId/admin" element={<RequireAuth><LeagueAdmin /></RequireAuth>} />
          <Route path="/league/:leagueId/history" element={<RequireAuth><LeagueHistory /></RequireAuth>} />
          <Route path="/game/:matchId" element={<RequireAuth><GamePage /></RequireAuth>} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer className="border-t border-navy-100 dark:border-navy-800 py-6 text-center text-xs text-navy-400">
        Weekend Chess League — play with friends, every weekend. ♟
      </footer>
    </div>
  );
}
