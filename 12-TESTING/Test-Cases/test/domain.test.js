import test from "node:test";
import assert from "node:assert/strict";

import {
  DEFAULT_FOCUS_POLICY,
  DEFAULT_TIMER_CONFIG,
  createFocusSession,
  advanceFocusSession,
  pauseFocusSession,
  resumeFocusSession,
  endFocusSession
} from "../../../05-BACKEND/Business-Logic/domain/focus.js";
import {
  calculateFocusReward,
  applyForestConsequence
} from "../../../05-BACKEND/Business-Logic/domain/rewards.js";
import {
  createTask,
  recordTaskFocusMinutes,
  completeTask,
  createPlannedFocusBlock
} from "../../../05-BACKEND/Business-Logic/domain/tasks.js";
import {
  createDomainEvent,
  eventsForFocusOutcome
} from "../../../05-BACKEND/Business-Logic/domain/events.js";
import { stageForFocusProgress } from "../../../05-BACKEND/Business-Logic/domain/trees.js";

const at = (seconds) =>
  new Date(Date.parse("2026-01-01T00:00:00.000Z") + seconds * 1000).toISOString();

function makeSession(overrides = {}) {
  return createFocusSession({
    id: "session-1",
    userId: "user-1",
    taskId: "task-1",
    startedAt: at(0),
    timer: DEFAULT_TIMER_CONFIG,
    policy: DEFAULT_FOCUS_POLICY,
    ...overrides
  });
}

test("requires a task before a focus session can start", () => {
  assert.throws(
    () => createFocusSession({ id: "session-1", userId: "user-1", taskId: "", startedAt: at(0) }),
    /task/i
  );
});

test("completes a focus session at the configured duration", () => {
  const session = advanceFocusSession(makeSession(), at(25 * 60));

  assert.equal(session.status, "completed");
  assert.equal(session.outcome, "completed");
  assert.equal(session.activeFocusSeconds, 25 * 60);
  assert.equal(session.rewardEligible, true);
  assert.equal(session.endedAt, at(25 * 60));
});

test("a selected duration sets the target but every session starts with zero focused time", () => {
  const session = makeSession({
    timer: { ...DEFAULT_TIMER_CONFIG, focusSeconds: 75 * 60 }
  });

  assert.equal(session.status, "running");
  assert.equal(session.activeFocusSeconds, 0);
  assert.equal(session.requestedFocusSeconds, 75 * 60);

  const inProgress = advanceFocusSession(session, at(74 * 60 + 59));
  assert.equal(inProgress.status, "running");
  assert.equal(inProgress.activeFocusSeconds, 74 * 60 + 59);

  const completed = advanceFocusSession(inProgress, at(75 * 60));
  assert.equal(completed.status, "completed");
  assert.equal(completed.activeFocusSeconds, 75 * 60);
});

test("tree growth uses actual focus ratio and never skips the sapling start", () => {
  const requested = 75 * 60;
  assert.equal(
    stageForFocusProgress({ activeFocusSeconds: 0, requestedFocusSeconds: requested }),
    "sapling"
  );
  assert.equal(
    stageForFocusProgress({ activeFocusSeconds: 1439, requestedFocusSeconds: requested }),
    "sapling"
  );
  assert.equal(
    stageForFocusProgress({ activeFocusSeconds: 1440, requestedFocusSeconds: requested }),
    "bush"
  );
  assert.equal(
    stageForFocusProgress({ activeFocusSeconds: 2879, requestedFocusSeconds: requested }),
    "bush"
  );
  assert.equal(
    stageForFocusProgress({ activeFocusSeconds: 2880, requestedFocusSeconds: requested }),
    "shrub"
  );
  assert.equal(
    stageForFocusProgress({ activeFocusSeconds: 4499, requestedFocusSeconds: requested }),
    "shrub"
  );
  assert.equal(
    stageForFocusProgress({ activeFocusSeconds: requested, requestedFocusSeconds: requested }),
    "small"
  );
});

test("allows one bounded pause and resumes with active time preserved", () => {
  let session = advanceFocusSession(makeSession(), at(10 * 60));
  session = pauseFocusSession(session, at(10 * 60));
  session = resumeFocusSession(session, at(10 * 60 + DEFAULT_FOCUS_POLICY.pauseLimitSeconds - 1));
  session = advanceFocusSession(session, at(25 * 60 + DEFAULT_FOCUS_POLICY.pauseLimitSeconds - 1));

  assert.equal(session.status, "completed");
  assert.equal(session.activeFocusSeconds, 25 * 60);
  assert.equal(session.pauseCount, 1);
  assert.equal(session.pausedSeconds, DEFAULT_FOCUS_POLICY.pauseLimitSeconds - 1);
});

test("rejects a second pause when the policy limit is reached", () => {
  let session = advanceFocusSession(makeSession(), at(60));
  session = pauseFocusSession(session, at(60));
  session = resumeFocusSession(session, at(60));
  session = pauseFocusSession(session, at(120));

  assert.equal(session.status, "failed");
  assert.equal(session.failureReason, "pause_limit_reached");
  assert.equal(session.rewardEligible, false);
});

test("fails a session when the pause grace window expires", () => {
  let session = pauseFocusSession(makeSession(), at(0));
  session = advanceFocusSession(session, at(DEFAULT_FOCUS_POLICY.pauseLimitSeconds + 1));

  assert.equal(session.status, "failed");
  assert.equal(session.outcome, "pause_timeout");
  assert.equal(session.rewardEligible, false);
  assert.equal(session.failureReason, "pause_timeout");
});

test("fails on a backwards server clock instead of granting impossible time", () => {
  const session = advanceFocusSession(makeSession(), at(-1));

  assert.equal(session.status, "failed");
  assert.equal(session.outcome, "clock_anomaly");
  assert.equal(session.activeFocusSeconds, 0);
});

test("early end remains recoverable and records partial active time", () => {
  let session = advanceFocusSession(makeSession(), at(8 * 60));
  session = endFocusSession(session, at(8 * 60), "user_ended");

  assert.equal(session.status, "failed");
  assert.equal(session.outcome, "user_ended");
  assert.equal(session.activeFocusSeconds, 8 * 60);
  assert.equal(session.rewardEligible, false);
});

test("reward calculation separates spendable cosmetic currency from competition", () => {
  const reward = calculateFocusReward({
    activeFocusSeconds: 25 * 60,
    requestedFocusSeconds: 25 * 60
  });

  assert.deepEqual(reward, {
    eligibility: "full",
    xp: 30,
    cosmeticCurrency: 10,
    competitiveScore: 0,
    trackedMinutes: 25
  });
});

test("partial focus earns reduced XP but no competitive score", () => {
  const reward = calculateFocusReward({
    activeFocusSeconds: 15 * 60,
    requestedFocusSeconds: 25 * 60
  });

  assert.equal(reward.eligibility, "partial");
  assert.equal(reward.xp, 15);
  assert.equal(reward.cosmeticCurrency, 0);
  assert.equal(reward.competitiveScore, 0);
  assert.equal(reward.trackedMinutes, 15);
});

test("forest consequence never destroys trees", () => {
  assert.deepEqual(
    applyForestConsequence({ wither: 20 }, { kind: "failure", reason: "user_ended" }),
    {
      wither: 30,
      destroyed: false,
      repairable: true
    }
  );

  assert.deepEqual(applyForestConsequence({ wither: 95 }, { kind: "success" }), {
    wither: 87,
    destroyed: false,
    repairable: true
  });
});

test("task focus minutes are tracked without automatically completing the task", () => {
  const task = createTask({
    id: "task-1",
    userId: "user-1",
    title: "Write outline",
    estimateMinutes: 20
  });
  const tracked = recordTaskFocusMinutes(task, 25);

  assert.equal(tracked.trackedMinutes, 25);
  assert.equal(tracked.status, "in_progress");
  assert.equal(completeTask(tracked).status, "completed");
});

test("planned focus blocks are timezone-aware", () => {
  const block = createPlannedFocusBlock({
    id: "block-1",
    userId: "user-1",
    taskId: "task-1",
    startsAt: "2026-01-02T09:00:00.000Z",
    endsAt: "2026-01-02T09:25:00.000Z",
    timezone: "America/New_York"
  });

  assert.equal(block.timezone, "America/New_York");
  assert.equal(block.status, "planned");
});

test("domain events are immutable and carry an idempotency key", () => {
  const event = createDomainEvent({
    id: "event-1",
    type: "focus.session.completed",
    aggregateType: "focus_session",
    aggregateId: "session-1",
    userId: "user-1",
    occurredAt: at(25 * 60),
    idempotencyKey: "finalize-session-1",
    payload: { trackedMinutes: 25 }
  });

  assert.equal(Object.isFrozen(event), true);
  assert.equal(Object.isFrozen(event.payload), true);
  assert.throws(() => {
    event.payload.trackedMinutes = 99;
  }, TypeError);
});

test("focus outcome events are deterministic and append-only", () => {
  const session = advanceFocusSession(makeSession(), at(25 * 60));
  const events = eventsForFocusOutcome({
    session,
    userId: "user-1",
    reward: calculateFocusReward({
      activeFocusSeconds: session.activeFocusSeconds,
      requestedFocusSeconds: session.requestedFocusSeconds
    })
  });

  assert.deepEqual(
    events.map((event) => event.type),
    [
      "focus.session.started",
      "focus.session.completed",
      "task.focus_minutes.recorded",
      "forest.reward.granted"
    ]
  );
  assert.equal(
    events.every((event) => Object.isFrozen(event)),
    true
  );
});

test("a failed session produces no forest reward event", () => {
  let session = advanceFocusSession(makeSession(), at(5 * 60));
  session = endFocusSession(session, at(5 * 60), "user_ended");
  const reward = calculateFocusReward({
    activeFocusSeconds: session.activeFocusSeconds,
    requestedFocusSeconds: session.requestedFocusSeconds
  });
  const events = eventsForFocusOutcome({ session, userId: "user-1", reward });

  assert.deepEqual(
    events.map((event) => event.type),
    ["focus.session.started", "focus.session.failed", "task.focus_minutes.recorded"]
  );
  assert.equal(
    events.some((event) => event.type === "forest.reward.granted"),
    false
  );
});
