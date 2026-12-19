/**
 * useForest Hook — Timberloop / Focus Forge
 * 
 * Handles forest progression state with backend synchronization.
 * Manages tree growth, species, and stage tracking.
 * 
 * Usage:
 *   const { trees, plantTree, species, buySpecies } = useForest();
 *   ...
 */

import { useEffect, useState } from 'react';
import { useStore } from '@/State/store';

export function useForest() {
  const [trees, setTrees] = useState([]);
  const [species, setSpecies] = useState({});
  const [ownedSpecies, setOwnedSpecies] = useState(new Set());
  const { plantTree: plantTreeStore, loadSpecies, buySpecies: buySpeciesStore } = useStore();

  // Load species catalogue and owned species from backend
  useEffect(() => {
    loadSpecies().then(({ catalogue, owned }) => {
      setSpecies(catalogue);
      setOwnedSpecies(new Set(owned));
    });
  }, [loadSpecies]);

  // Plant a tree for completed session
  const plantTree = async (sessionId, durationMinutes) => {
    try {
      const result = await plantTreeStore({ sessionId, durationMinutes });
      setTrees(result.trees);
      // Update owned species if new species unlocked
      if (result.newSpecies) {
        setOwnedSpecies(prev => new Set([...prev, result.newSpecies]));
      }
      return result;
    } catch (err) {
      console.error('Failed to plant tree:', err);
      throw err;
    }
  };

  // Purchase a species from shop
  const buySpecies = async (speciesId) => {
    try {
      const result = await buySpeciesStore(speciesId);
      setOwnedSpecies(prev => new Set([...prev, speciesId]));
      setSpecies(prev => ({
        ...prev,
        [speciesId]: { ...prev[speciesId], owned: true, purchasedAt: result.purchasedAt },
      }));
      return result;
    } catch (err) {
      console.error('Failed to purchase species:', err);
      throw err;
    }
  };

  return {
    trees,
    species,
    ownedSpecies,
    plantTree,
    buySpecies,
    clearOwned: () => setOwnedSpecies(new Set()),
  };
}