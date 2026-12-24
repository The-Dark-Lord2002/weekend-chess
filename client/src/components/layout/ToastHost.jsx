import { Link } from 'react-router-dom';
import { useNotifications } from '../../context/NotificationContext.jsx';
import { BellRing, X } from 'lucide-react';

export default function ToastHost() {
  const { toast, dismissToast } = useNotifications();
  if (!toast) return null;
  return (
    <div className="fixed top-20 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] animate-fade-in">
      <div className="card shadow-card-hover p-4 flex gap-3 items-start border-l-4 border-l-royal-500">
        <BellRing size={20} className="text-royal-500 shrink-0 mt-0.5" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">{toast.title}</p>
          <p className="text-xs text-navy-500 dark:text-navy-400 mt-0.5 line-clamp-2">{toast.body}</p>
          {toast.link && (
            <Link to={toast.link} onClick={dismissToast} className="inline-block mt-2 text-xs font-bold text-royal-600 dark:text-royal-300 hover:underline">
              View →
            </Link>
          )}
        </div>
        <button onClick={dismissToast} className="p-1 text-navy-400 hover:text-navy-700" aria-label="Dismiss">
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
