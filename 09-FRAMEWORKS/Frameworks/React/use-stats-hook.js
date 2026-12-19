/**
 * useStats Hook — Timberloop / Focus Forge
 * 
 * Handles statistics and daily/weekly metrics state.
 * Aggregates focus session data for presentation.
 * 
 * Usage:
 *   const { summary, daily, weekly, reload } = useStats();
 *   ...
 */

import { useEffect, useState } from 'react';
import { useStore } from '@/State/store';

export function useStats() {
  const [summary, setSummary] = useState({});
  const [daily, setDaily] = useState({});
  const [weekly, setWeekly] = useState({});
  const { loadSummary, loadDaily, loadWeekly } = useStore();

  // Load statistics from backend
  useEffect(() => {
    loadSummary().then((data) => {
      setSummary(data.summary);
      setDaily(data.daily);
      setWeekly(data.weekly);
    });
  }, [loadSummary]);

  // Refresh statistics (manual reload)
  const reload = async () => {
    loadSummary().then((data) => {
      setSummary(data.summary);
      setDaily(data.daily);
      setWeekly(data.weekly);
    });
  };

  return {
    summary,
    daily,
    weekly,
    reload,
  };
}