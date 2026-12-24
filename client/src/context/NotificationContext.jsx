import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext.jsx';
import { useSocket } from './SocketContext.jsx';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [toast, setToast] = useState(null);

  const load = useCallback(async () => {
    if (!user) { setNotifications([]); setUnread(0); return; }
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications);
      setUnread(data.unread);
    } catch { /* non-fatal */ }
  }, [user?.id]);

  useEffect(() => { load(); }, [load]);

  // Live push notifications
  useEffect(() => {
    if (!socket || !user) return;
    const onNew = (note) => {
      setNotifications((prev) => [note, ...prev].slice(0, 50));
      setUnread((u) => u + 1);
      setToast({ title: note.title, body: note.body, link: note.link, type: note.type });
      setTimeout(() => setToast(null), 6000);
    };
    socket.on('notification:new', onNew);
    return () => socket.off('notification:new', onNew);
  }, [socket, user?.id]);

  const markAllRead = useCallback(async () => {
    setUnread(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try { await api.post('/notifications/read', {}); } catch { /* optimistic */ }
  }, []);

  return (
    <NotificationContext.Provider value={{ notifications, unread, load, markAllRead, toast, dismissToast: () => setToast(null) }}>
      {children}
    </NotificationContext.Provider>
  );
}

export const useNotifications = () => useContext(NotificationContext);
