/**
 * useShop Hook — Timberloop / Focus Forge
 * 
 * Handles shop inventory, purchases, and species catalogue state.
 * Idempotent purchase flow with balance tracking.
 * 
 * Usage:
 *   const { inventory, catalogue, balance, purchase } = useShop();
 *   ...
 */

import { useEffect, useState } from 'react';
import { useStore } from '@/State/store';

export function useShop() {
  const [inventory, setInventory] = useState([]);
  const [catalogue, setCatalogue] = useState({});
  const [balance, setBalance] = useState({ xp: 0, currency: 0 });
  const { loadInventory, loadCatalogue, purchase: purchaseStore } = useStore();

  // Load inventory and catalogue from backend
  useEffect(() => {
    loadInventory().then(({ inventory, balance: userBalance }) => {
      setInventory(inventory);
      setBalance(userBalance);
    });
    loadCatalogue().then((catalogue) => setCatalogue(catalogue));
  }, [loadInventory, loadCatalogue]);

  // Purchase an item from the shop
  const purchase = async (itemId, idempotencyKey) => {
    try {
      const result = await purchaseStore({ itemId, idempotencyKey });
      setInventory(result.inventory);
      setBalance(result.balance);
      return result;
    } catch (err) {
      console.error('Purchase failed:', err);
      throw err;
    }
  };

  // Check if species is owned
  const isOwned = (speciesId) => ownedSpecies.has(speciesId);

  // Get affordable species (within current balance)
  const affordableSpecies = () => {
    const affordable = [];
    Object.entries(catalogue).forEach(([id, info]) => {
      if (info.cost <= balance.xp && !isOwned(id)) {
        affordable.push(id);
      }
    });
    return affordable;
  };

  return {
    inventory,
    catalogue,
    balance,
    purchase,
    isOwned,
    affordableSpecies,
    clearInventory: () => setInventory([]),
  };
}