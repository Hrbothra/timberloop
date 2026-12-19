/**
 * useSession Hook — Timberloop / Focus Forge
 * 
 * Handles focus session state with backend synchronization.
 * Cached UI state + authoritative backend data.
 * 
 * Usage:
 *   const { session, isFocused, start, complete, error } = useSession();
 *   ...
 */

import { useEffect, useState } from 'react';
import { useStore } from '@/State/store';

export function useSession() {
  const [isFocused, setIsFocused] = useState(false);
  const [session, setSession] = useState(null);
  const [error, setError] = useState(null);
  const { init, start: startStore, complete: completeStore } = useStore();

  // Initialize session from backend on mount
  useEffect(() => {
    init().catch((err) => {
      console.warn('Session init failed, starting fresh:', err);
      setError(err);
    });
  }, [init]);

  // Start a new focus session
  const start = async (durationMinutes = 25) => {
    try {
      setIsFocused(true);
      setError(null);
      await startStore(durationMinutes);
    } catch (err) {
      setIsFocused(false);
      setError(err);
      throw err;
    }
  };

  // Complete a focus session and apply reward policy
  const complete = async () => {
    try {
      const result = await completeStore();
      setIsFocused(false);
      setSession(result.session);
      return result;
    } catch (err) {
      setError(err);
      throw err;
    }
  };

  return {
    session,
    isFocused,
    start,
    complete,
    error,
    clearError: () => setError(null),
  };
}