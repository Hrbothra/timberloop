/**
 * Focus Forge — Forest Routes
 */

import { forestPersistenceService } from "../../Services/forestPersistenceService.js";
import { treeProgressionService } from "../../Services/treeProgressionService.js";
import { requireAuthMiddleware } from "../../Middleware/authMiddleware.js";
import { assertString, assertInteger } from "../../Validation/validators.js";

export function registerForestRoutes(router) {
  const getForest = async (req, reply) => {
    await requireAuthMiddleware(req);
    const forest = await forestPersistenceService.getUserForest(req.userId);
    reply.send(forest);
  };
  router.get("/api/forest", getForest);
  router.get("/api/forest/trees", getForest);

  router.post("/api/forest/tree", async (req, reply) => {
    await requireAuthMiddleware(req);
    const { speciesId = "oak", focusMinutes = 0, outcome = "completed" } = req.body ?? {};
    const tree = await forestPersistenceService.plantTree(req.userId, {
      speciesId: assertString(speciesId, "speciesId", 1, 100),
      focusMinutes: assertInteger(focusMinutes, "focusMinutes", 0, 10000),
      outcome: assertString(outcome, "outcome", 1, 20)
    });
    reply.status(201).send(tree);
  });

  router.post("/api/forest/trees/:id/grow", async (req, reply) => {
    await requireAuthMiddleware(req);
    const result = await treeProgressionService.advanceTree(
      req.params.id,
      req.userId,
      "manual_grow"
    );
    reply.send(result);
  });

  router.delete("/api/forest/trees/:id", async (req, reply) => {
    await requireAuthMiddleware(req);
    const result = await treeProgressionService.removeTree(req.params.id, req.userId);
    reply.send(result);
  });
}
