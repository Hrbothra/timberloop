export const EVENT_SCHEMA_VERSION = 1;

export function createDomainEvent({
  id,
  type,
  aggregateType,
  aggregateId,
  userId,
  occurredAt,
  idempotencyKey,
  payload = {}
}) {
  requireText(id, "event id");
  requireText(type, "event type");
  requireText(aggregateType, "aggregate type");
  requireText(aggregateId, "aggregate id");
  requireText(userId, "user id");
  requireText(idempotencyKey, "idempotency key");
  const timestamp = parseTimestamp(occurredAt, "occurredAt");
  const event = {
    id,
    type,
    aggregateType,
    aggregateId,
    userId,
    occurredAt: timestamp,
    idempotencyKey,
    payload: deepFreeze(structuredClone(payload)),
    schemaVersion: EVENT_SCHEMA_VERSION
  };
  return Object.freeze(event);
}

export function eventsForFocusOutcome({ session, userId, reward }) {
  if (!session || !userId || !reward)
    throw new TypeError("Session, user, and reward are required.");
  const base = {
    aggregateType: "focus_session",
    aggregateId: session.id,
    userId,
    occurredAt: session.endedAt || session.started_at
  };
  const events = [
    createDomainEvent({
      ...base,
      id: `${session.id}:started`,
      type: "focus.session.started",
      idempotencyKey: `${session.id}:started`,
      occurredAt: session.startedAt,
      payload: { taskId: session.taskId, requestedFocusSeconds: session.requestedFocusSeconds }
    })
  ];

  const terminalType =
    session.outcome === "completed" ? "focus.session.completed" : "focus.session.failed";
  events.push(
    createDomainEvent({
      ...base,
      id: `${session.id}:terminal`,
      type: terminalType,
      idempotencyKey: `${session.id}:terminal`,
      payload: {
        taskId: session.taskId,
        outcome: session.outcome,
        activeFocusSeconds: session.activeFocusSeconds,
        pausedSeconds: session.pausedSeconds,
        rewardEligible: session.rewardEligible
      }
    })
  );

  if (reward.trackedMinutes > 0) {
    events.push(
      createDomainEvent({
        ...base,
        id: `${session.id}:task-minutes`,
        type: "task.focus_minutes.recorded",
        idempotencyKey: `${session.id}:task-minutes`,
        aggregateType: "task",
        aggregateId: session.taskId,
        payload: { minutes: reward.trackedMinutes, sourceSessionId: session.id }
      })
    );
  }

  if (reward.xp > 0 || reward.cosmeticCurrency > 0) {
    events.push(
      createDomainEvent({
        ...base,
        id: `${session.id}:reward`,
        type: "forest.reward.granted",
        idempotencyKey: `${session.id}:reward`,
        aggregateType: "forest",
        aggregateId: userId,
        payload: {
          eligibility: reward.eligibility,
          xp: reward.xp,
          cosmeticCurrency: reward.cosmeticCurrency,
          competitiveScore: reward.competitiveScore
        }
      })
    );
  }

  return events;
}

export function eventForTreeStageAdvanced({ tree, userId, fromStage, toStage }) {
  if (!tree || !userId || !fromStage || !toStage) {
    throw new TypeError("Tree, userId, fromStage, and toStage are required.");
  }
  return createDomainEvent({
    id: `${tree.id}:stage:${toStage}`,
    type: "tree.stage.advanced",
    aggregateType: "tree",
    aggregateId: tree.id,
    userId,
    occurredAt: tree.updatedAt || new Date().toISOString(),
    idempotencyKey: `${tree.id}:stage:${toStage}`,
    payload: {
      treeId: tree.id,
      speciesId: tree.speciesId || tree.species_id,
      fromStage,
      toStage
    }
  });
}

export function eventForTreeMatured({ tree, userId }) {
  if (!tree || !userId) {
    throw new TypeError("Tree and userId are required.");
  }
  return createDomainEvent({
    id: `${tree.id}:matured`,
    type: "tree.matured",
    aggregateType: "tree",
    aggregateId: tree.id,
    userId,
    occurredAt: tree.updatedAt || new Date().toISOString(),
    idempotencyKey: `${tree.id}:matured`,
    payload: {
      treeId: tree.id,
      speciesId: tree.speciesId || tree.species_id,
      stage: "mature"
    }
  });
}

export function eventForSpeciesUnlocked({ userId, speciesId, source = "shop" }) {
  if (!userId || !speciesId) {
    throw new TypeError("userId and speciesId are required.");
  }
  return createDomainEvent({
    id: `${userId}:unlocked:${speciesId}`,
    type: "species.unlocked",
    aggregateType: "inventory",
    aggregateId: speciesId,
    userId,
    occurredAt: new Date().toISOString(),
    idempotencyKey: `${userId}:unlocked:${speciesId}`,
    payload: { speciesId, source }
  });
}

export function eventForPurchaseCompleted({ purchase, userId }) {
  if (!purchase || !userId) {
    throw new TypeError("Purchase and userId are required.");
  }
  return createDomainEvent({
    id: `${purchase.id}:completed`,
    type: "purchase.completed",
    aggregateType: "purchase",
    aggregateId: purchase.id,
    userId,
    occurredAt: purchase.createdAt || new Date().toISOString(),
    idempotencyKey: purchase.idempotencyKey || `${purchase.id}:completed`,
    payload: {
      purchaseId: purchase.id,
      itemId: purchase.itemId || purchase.item_id,
      cost: purchase.cost,
      currency: purchase.currency
    }
  });
}

export function eventForStreakMilestone({ userId, streakDays }) {
  if (!userId || !Number.isInteger(streakDays)) {
    throw new TypeError("userId and streakDays are required.");
  }
  return createDomainEvent({
    id: `${userId}:streak:${streakDays}`,
    type: "streak.milestone",
    aggregateType: "user",
    aggregateId: userId,
    userId,
    occurredAt: new Date().toISOString(),
    idempotencyKey: `${userId}:streak:${streakDays}`,
    payload: { streakDays }
  });
}

export function eventForRankedMatchCompleted({ match, answer1, answer2 }) {
  if (!match || !answer1 || !answer2) {
    throw new TypeError("Match, answer1, and answer2 are required.");
  }
  const base = {
    aggregateType: "ranked_match",
    aggregateId: match.id,
    userId: match.player1_id, // We can choose one of the players, or we can make two events? We'll make one event for the match.
    occurredAt: match.completed_at || new Date().toISOString()
  };
  return [
    createDomainEvent({
      ...base,
      id: `${match.id}:completed`,
      type: "ranked.match.completed",
      idempotencyKey: `${match.id}:completed`,
      occurredAt: match.completed_at || new Date().toISOString(),
      payload: {
        matchId: match.id,
        player1Id: match.player1_id,
        player2Id: match.player2_id,
        winnerId: match.winner_id,
        loserId: match.loser_id,
        player1Answer: answer1.answer_text,
        player2Answer: answer2.answer_text,
        player1AnswerScore: answer1.answer_score,
        player2AnswerScore: answer2.answer_score,
        questionText: answer1.question_text // We assume the question is the same for both? Or we can store both? We'll use the first one for simplicity.
      }
    })
  ];
}

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  Object.freeze(value);
  Object.values(value).forEach(deepFreeze);
  return value;
}

function requireText(value, label) {
  if (typeof value !== "string" || value.trim() === "")
    throw new TypeError(`${label} is required.`);
}

function parseTimestamp(value, label) {
  const parsed = new Date(value);
  if (!value || Number.isNaN(parsed.getTime()))
    throw new TypeError(`${label} must be a valid timestamp.`);
  return parsed.toISOString();
}