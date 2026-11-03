/**
 * Focus Forge — Tree Progression Service
 *
 * Responsibilities:
 * - Deterministic progression: sapling -> bush -> shrub -> small -> mature
 * - Enforce ownership and progression boundary conditions
 * - Prevent duplicate progression races via row-level locks
 * - Persist progression history
 * - Emit domain events (tree.stage.advanced, tree.matured)
 */

import { withTransaction, forestQueries, sessionQueries } from "../../06-DATABASE/Seed-Data/db.js";
import { TREE_STAGES, stageForFocusProgress } from "../Business-Logic/domain/trees.js";
import { eventForTreeStageAdvanced, eventForTreeMatured } from "../Business-Logic/domain/events.js";
import { domainEventBus } from "./domainEventsService.js";

function createError(code, message, statusCode = 400) {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

export const treeProgressionService = Object.freeze({
  /**
   * Advance a tree to its next life stage.
   */
  async advanceTree(treeId, userId, reason = "user_interaction") {
    if (!userId) throw createError("UNAUTHORIZED", "Authentication required.", 401);
    if (!treeId) throw createError("INVALID_TREE_ID", "Tree ID is required.", 400);

    return withTransaction(async (client) => {
      // Lock row to prevent concurrent progression race
      const treeRecord = await forestQueries.findForUpdate(client, treeId, userId);
      if (!treeRecord) {
        throw createError("TREE_NOT_FOUND", "Tree not found or access denied.", 404);
      }

      const domainTree = mapSaplingRecord(treeRecord);
      const session = await sessionQueries.findById(client, treeRecord.focus_session_id, userId);
      if (!session) {
        throw createError("SESSION_NOT_FOUND", "The tree's focus session no longer exists.", 409);
      }
      const canonicalStage = stageForFocusProgress({
        activeFocusSeconds: Number(session.active_focus_seconds),
        requestedFocusSeconds: Number(session.requested_focus_seconds)
      });
      const currentIndex = TREE_STAGES.indexOf(domainTree.stage);
      const canonicalIndex = TREE_STAGES.indexOf(canonicalStage);
      if (canonicalIndex <= currentIndex) {
        return {
          tree: domainTree,
          advanced: false,
          matured: domainTree.stage === "mature"
        };
      }
      const progression = {
        fromStage: domainTree.stage,
        toStage: canonicalStage,
        matured: canonicalStage === "mature"
      };

      // Update stage in database from server-authoritative focus progress
      const updatedRecord = await forestQueries.updateStage(client, treeId, progression.toStage);

      // Record progression history
      await forestQueries.recordProgression(client, {
        treeId,
        userId,
        fromStage: progression.fromStage,
        toStage: progression.toStage,
        reason
      });

      const updatedDomainTree = mapSaplingRecord(updatedRecord);

      // Emit domain event
      const advanceEvent = eventForTreeStageAdvanced({
        tree: updatedDomainTree,
        userId,
        fromStage: progression.fromStage,
        toStage: progression.toStage
      });
      await domainEventBus.recordAndDispatch(client, advanceEvent);

      if (progression.matured) {
        const matureEvent = eventForTreeMatured({
          tree: updatedDomainTree,
          userId
        });
        await domainEventBus.recordAndDispatch(client, matureEvent);
      }

      return {
        tree: updatedDomainTree,
        advanced: true,
        matured: progression.matured
      };
    });
  },

  /**
   * Remove a tree from the forest.
   */
  async removeTree(treeId, userId) {
    if (!userId) throw createError("UNAUTHORIZED", "Authentication required.", 401);
    if (!treeId) throw createError("INVALID_TREE_ID", "Tree ID is required.", 400);

    return withTransaction(async (client) => {
      const deleted = await forestQueries.delete(client, treeId, userId);
      if (!deleted) {
        throw createError("TREE_NOT_FOUND", "Tree not found or access denied.", 404);
      }
      return { success: true };
    });
  }
});

function mapSaplingRecord(r) {
  return {
    id: r.id,
    userId: r.user_id,
    focusSessionId: r.focus_session_id,
    speciesId: r.species_id,
    stage: r.stage,
    position: [Number(r.position_x), Number(r.position_y), Number(r.position_z)],
    rotationY: Number(r.rotation_y),
    scale: Number(r.scale),
    seed: Number(r.seed),
    alive: Boolean(r.alive),
    focusMinutes: Number(r.focus_minutes),
    plantedAt: r.planted_at instanceof Date ? r.planted_at.toISOString() : r.planted_at,
    createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : r.created_at,
    updatedAt: r.updated_at instanceof Date ? r.updated_at.toISOString() : r.updated_at
  };
}
