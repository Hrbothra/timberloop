/**
 * Focus Forge — Economy Domain Logic
 *
 * Responsibilities:
 * - Species catalog definitions and unlock rules
 * - Purchase validation and double-spending protection
 * - Balance updates and audit logging validation
 * - Prevention of client-controlled currency manipulation
 */

export const DEFAULT_SPECIES_CATALOG = Object.freeze([
  {
    id: "oak",
    name: "English Oak",
    speciesId: "oak",
    cost: 0,
    currency: "xp",
    description: "The steadfast classic — your first companion.",
    rarity: "starter",
    starter: true
  },
  {
    id: "cherry",
    name: "Spring Cherry",
    speciesId: "cherry",
    cost: 180,
    currency: "xp",
    description: "Heads of pale blossom that drift in the wind.",
    rarity: "rare",
    starter: false
  },
  {
    id: "pine",
    name: "Noble Pine",
    speciesId: "pine",
    cost: 260,
    currency: "xp",
    description: "A patient evergreen that towers above the rest.",
    rarity: "legendary",
    starter: false
  }
]);

export function getCatalogItem(catalog, itemId) {
  const list = Array.isArray(catalog) && catalog.length > 0 ? catalog : DEFAULT_SPECIES_CATALOG;
  return list.find((item) => item.id === itemId) ?? null;
}

/**
 * Validate a purchase attempt before entering the database transaction.
 */
export function validatePurchase({ userBalance, item, ownedSpeciesIds = [] }) {
  if (!item) {
    const error = new Error("Requested species does not exist.");
    error.code = "ITEM_NOT_FOUND";
    error.statusCode = 404;
    throw error;
  }

  if (ownedSpeciesIds.includes(item.id) || ownedSpeciesIds.includes(item.speciesId)) {
    const error = new Error("Species is already owned.");
    error.code = "ALREADY_OWNED";
    error.statusCode = 409;
    throw error;
  }

  const currencyKey = item.currency === "xp" ? "xp" : "cosmeticCurrency";
  const currentBalance = Number(userBalance?.[currencyKey] ?? userBalance?.[item.currency] ?? 0);

  if (currentBalance < item.cost) {
    const error = new Error(
      `Insufficient ${item.currency.toUpperCase()} balance. Requires ${item.cost}, has ${currentBalance}.`
    );
    error.code = "INSUFFICIENT_BALANCE";
    error.statusCode = 400;
    error.required = item.cost;
    error.current = currentBalance;
    throw error;
  }

  return {
    valid: true,
    currencyKey,
    currentBalance,
    cost: item.cost,
    balanceAfter: currentBalance - item.cost
  };
}

/**
 * Apply purchase deduction and produce immutable new balance.
 */
export function applyPurchaseDeduction(balance, item) {
  const validation = validatePurchase({ userBalance: balance, item });
  const updated = structuredClone(balance);

  if (validation.currencyKey === "xp") {
    updated.xp = validation.balanceAfter;
  } else {
    updated.cosmeticCurrency = validation.balanceAfter;
  }

  return Object.freeze(updated);
}
