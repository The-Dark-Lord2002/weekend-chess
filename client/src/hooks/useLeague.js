import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import api from '../services/api';

export function useLeague() {
  const { leagueId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    try {
      const { data: d } = await api.get(`/leagues/${leagueId}`);
      setData(d);
      setError('');
    } catch (err) {
      setError(err?.response?.data?.error || 'League not found');
    } finally {
      setLoading(false);
    }
  }, [leagueId]);

  useEffect(() => { reload(); }, [reload]);

  return { leagueId, data, error, loading, reload };
}
