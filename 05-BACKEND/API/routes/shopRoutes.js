/**
 * Focus Forge — Shop & Economy Routes
 */

import { economyService } from "../../Services/economyService.js";
import { requireAuthMiddleware } from "../../Middleware/authMiddleware.js";
import { assertString } from "../../Validation/validators.js";

export function registerShopRoutes(router) {
  router.get("/api/shop/catalog", async (req, reply) => {
    const items = await economyService.getCatalog();
    reply.send({ items });
  });

  router.get("/api/shop/inventory", async (req, reply) => {
    await requireAuthMiddleware(req);
    const inventory = await economyService.getUserInventory(req.userId);
    reply.send(inventory);
  });

  router.post("/api/shop/purchase", async (req, reply) => {
    await requireAuthMiddleware(req);
    const { speciesId, idempotencyKey } = req.body ?? {};
    const result = await economyService.purchaseSpecies({
      userId: req.userId,
      speciesId: assertString(speciesId, "speciesId", 1, 100),
      idempotencyKey
    });
    reply.status(result.idempotent ? 200 : 201).send(result);
  });

  router.get("/api/shop/history", async (req, reply) => {
    await requireAuthMiddleware(req);
    const history = await economyService.getPurchaseHistory(req.userId);
    reply.send({ purchases: history });
  });
}
