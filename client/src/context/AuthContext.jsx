import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { destroySocket } from '../services/socket';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!localStorage.getItem('wcl_token')) {
      setUser(null); setProfile(null); setLoading(false);
      return;
    }
    try {
      const { data } = await api.get('/me');
      setUser(data.user);
      setProfile(data.profile);
    } catch {
      setUser(null); setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('wcl_token', data.token);
    setUser(data.user); setProfile(data.profile);
    return data;
  }, []);

  const register = useCallback(async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('wcl_token', data.token);
    setUser(data.user);
    await refresh();
    return data;
  }, [refresh]);

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout'); } catch { /* best-effort */ }
    localStorage.removeItem('wcl_token');
    destroySocket();
    setUser(null); setProfile(null);
  }, []);

  const value = { user, profile, loading, login, register, logout, refresh, setUser };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
