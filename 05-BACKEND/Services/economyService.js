/**
 * Focus Forge — Economy & Shop Service
 *
 * Responsibilities:
 * - Species shop unlocks and inventory
 * - Transactional purchase handling with row locks
 * - Balance integrity (prevent negative balances and double spending)
 * - Idempotency key replay protection
 * - Auditable currency transaction logs
 * - Domain events (purchase.completed, species.unlocked)
 */

import crypto from "node:crypto";
import { withTransaction, economyQueries } from "../../06-DATABASE/Seed-Data/db.js";
import { validatePurchase, DEFAULT_SPECIES_CATALOG } from "../Business-Logic/domain/economy.js";
import {
  eventForPurchaseCompleted,
  eventForSpeciesUnlocked
} from "../Business-Logic/domain/events.js";
import { domainEventBus } from "./domainEventsService.js";

function createError(code, message, statusCode = 400) {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

export const economyService = Object.freeze({
  /**
   * Return active species available in the shop catalog.
   */
  async getCatalog() {
    return withTransaction(async (client) => {
      const items = await economyQueries.listCatalog(client);
      return items.length > 0 ? items : DEFAULT_SPECIES_CATALOG;
    });
  },

  /**
   * Return user's unlocked species inventory and balances.
   */
  async getUserInventory(userId) {
    if (!userId) throw createError("UNAUTHORIZED", "Authentication required.", 401);

    return withTransaction(async (client) => {
      const owned = await economyQueries.listUnlockedSpecies(client, userId);
      const balance = await economyQueries.getBalance(client, userId);
      const catalog = await economyQueries.listCatalog(client);
      const items = catalog.length > 0 ? catalog : DEFAULT_SPECIES_CATALOG;
      const ownedSet = new Set(owned);

      // SPA-compatible inventory: every catalog item annotated with whether the
      // account already owns it (the free starter always reads as owned).
      const inventory = items.map((item) => ({
        id: item.id,
        name: item.name,
        cost: Number(item.cost ?? 0),
        currency: item.currency ?? "xp",
        rarity: item.rarity ?? "common",
        description: item.description ?? "",
        unlocked: ownedSet.has(item.id) || Number(item.cost ?? 0) === 0
      }));

      const xp = Number(balance.xp ?? 0);
      const cosmeticCurrency = Number(balance.cosmetic_currency ?? 0);

      return {
        inventory,
        ownedSpecies: owned,
        balances: { xp, cosmeticCurrency },
        xp,
        cosmetics: cosmeticCurrency,
        wither: Number(balance.wither ?? 0),
        updatedAt: balance.updated_at
      };
    });
  },

  /**
   * Purchase a species item from the shop (Transactional, Concurrency-Safe, Idempotent).
   */
  async purchaseSpecies({ userId, speciesId, idempotencyKey = null }) {
    if (!userId) throw createError("UNAUTHORIZED", "Authentication required.", 401);
    if (!speciesId) throw createError("INVALID_SPECIES_ID", "Species ID is required.", 400);
    if (
      idempotencyKey !== null &&
      (typeof idempotencyKey !== "string" ||
        idempotencyKey.trim().length === 0 ||
        idempotencyKey.length > 200)
    ) {
      throw createError(
        "INVALID_IDEMPOTENCY_KEY",
        "Idempotency key must be a non-empty string.",
        400
      );
    }
    const normalizedIdempotencyKey = idempotencyKey?.trim() || null;

    return withTransaction(async (client) => {
      // 1. Replay protection: check idempotency key if provided
      if (normalizedIdempotencyKey) {
        await economyQueries.lockIdempotencyKey(client, normalizedIdempotencyKey);
        const existingPurchase = await economyQueries.findPurchaseByIdempotencyKey(
          client,
          normalizedIdempotencyKey
        );
        if (existingPurchase) {
          if (existingPurchase.user_id !== userId) {
            throw createError(
              "IDEMPOTENCY_KEY_CONFLICT",
              "Idempotency key is already in use.",
              409
            );
          }
          if (existingPurchase.item_id !== speciesId) {
            throw createError(
              "IDEMPOTENCY_KEY_CONFLICT",
              "Idempotency key was previously used for a different species.",
              409
            );
          }
          const balance = await economyQueries.getBalance(client, userId);
          return {
            purchase: existingPurchase,
            balance: {
              xp: Number(balance.xp),
              cosmetics: Number(balance.cosmetic_currency)
            },
            idempotent: true
          };
        }
      }

      // 2. Lookup species
      let item = await economyQueries.findCatalogItem(client, speciesId);
      if (!item) {
        item = DEFAULT_SPECIES_CATALOG.find((i) => i.id === speciesId);
      }
      if (!item) {
        throw createError("ITEM_NOT_FOUND", "Species item not found.", 404);
      }

      // 3. Check existing ownership
      const owned = await economyQueries.listUnlockedSpecies(client, userId);
      if (owned.includes(item.id) || owned.includes(item.speciesId)) {
        throw createError("ALREADY_OWNED", "Species is already unlocked.", 409);
      }

      // 4. Lock balance row to prevent double spending
      const currentBalance = await economyQueries.getBalanceForUpdate(client, userId);

      // The balance lock serializes concurrent purchases by this account. Re-check
      // the idempotency key after acquiring it so a retry cannot spend twice.
      if (normalizedIdempotencyKey) {
        const committedPurchase = await economyQueries.findPurchaseByIdempotencyKey(
          client,
          normalizedIdempotencyKey
        );
        if (committedPurchase) {
          if (committedPurchase.user_id !== userId) {
            throw createError(
              "IDEMPOTENCY_KEY_CONFLICT",
              "Idempotency key is already in use.",
              409
            );
          }
          if (committedPurchase.item_id !== speciesId) {
            throw createError(
              "IDEMPOTENCY_KEY_CONFLICT",
              "Idempotency key was previously used for a different species.",
              409
            );
          }
          const balance = await economyQueries.getBalance(client, userId);
          return {
            purchase: committedPurchase,
            balance: {
              xp: Number(balance.xp),
              cosmetics: Number(balance.cosmetic_currency)
            },
            idempotent: true
          };
        }
      }

      // Validate funds
      const validation = validatePurchase({
        userBalance: {
          xp: Number(currentBalance.xp),
          cosmetics: Number(currentBalance.cosmetic_currency)
        },
        item,
        ownedSpeciesIds: owned
      });

      // 5. Deduct cost from balance
      const newXp = validation.currencyKey === "xp" ? validation.balanceAfter : currentBalance.xp;
      const newCosmetics =
        validation.currencyKey === "cosmeticCurrency"
          ? validation.balanceAfter
          : currentBalance.cosmetic_currency;

      const updatedBalance = await economyQueries.updateBalance(client, userId, {
        xp: newXp,
        cosmeticCurrency: newCosmetics
      });

      // 6. Record purchase
      const purchaseId = crypto.randomUUID();
      const purchaseRecord = await economyQueries.recordPurchase(client, {
        id: purchaseId,
        userId,
        itemId: item.id,
        cost: item.cost,
        currency: item.currency,
        idempotencyKey: normalizedIdempotencyKey
      });

      // 7. Record transaction audit log
      await economyQueries.recordTransaction(client, {
        id: crypto.randomUUID(),
        userId,
        currency: item.currency,
        amount: -item.cost,
        balanceAfter: validation.balanceAfter,
        source: "shop_purchase",
        referenceId: purchaseId,
        idempotencyKey: normalizedIdempotencyKey ? `${normalizedIdempotencyKey}:tx` : null
      });

      // 8. Unlock species for user
      await economyQueries.unlockSpecies(client, userId, item.id);

      // 9. Record and dispatch domain events
      const purchaseEvent = eventForPurchaseCompleted({
        purchase: purchaseRecord,
        userId
      });
      await domainEventBus.recordAndDispatch(client, purchaseEvent);

      const unlockEvent = eventForSpeciesUnlocked({
        userId,
        speciesId: item.id,
        source: "shop"
      });
      await domainEventBus.recordAndDispatch(client, unlockEvent);

      return {
        purchase: purchaseRecord,
        balance: {
          xp: Number(updatedBalance.xp),
          cosmetics: Number(updatedBalance.cosmetic_currency)
        },
        idempotent: false
      };
    });
  },

  async getPurchaseHistory(userId) {
    if (!userId) throw createError("UNAUTHORIZED", "Authentication required.", 401);
    return withTransaction(async (client) => {
      return economyQueries.listUserPurchases(client, userId);
    });
  }
});
