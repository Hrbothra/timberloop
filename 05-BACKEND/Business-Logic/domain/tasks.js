const TASK_STATUSES = new Set(["inbox", "planned", "in_progress", "completed", "archived"]);
const PRIORITIES = new Set(["low", "medium", "high"]);

export function createTask({
  id,
  userId,
  title,
  projectId = null,
  parentId = null,
  labels = [],
  priority = "medium",
  dueAt = null,
  timezone = "UTC",
  estimateMinutes = null,
  notes = "",
  recurrenceTemplateId = null,
  orderKey = "a0"
}) {
  requireText(id, "task id");
  requireText(userId, "user id");
  requireText(title, "task title");
  if (!PRIORITIES.has(priority)) throw new RangeError("Task priority is invalid.");
  if (parentId && parentId === id) throw new RangeError("A task cannot be its own parent.");
  if (estimateMinutes !== null && (!Number.isInteger(estimateMinutes) || estimateMinutes < 1)) {
    throw new RangeError("Task estimate must be a positive number of minutes.");
  }
  if (dueAt !== null) parseTimestamp(dueAt, "dueAt");
  validateTimezone(timezone);

  const now = new Date().toISOString();
  return {
    id,
    userId,
    projectId,
    parentId,
    title: title.trim(),
    labels: uniqueStrings(labels),
    priority,
    dueAt: dueAt ? parseTimestamp(dueAt, "dueAt") : null,
    timezone,
    estimateMinutes,
    trackedMinutes: 0,
    notes: String(notes),
    recurrenceTemplateId,
    orderKey,
    status: "inbox",
    completedAt: null,
    archivedAt: null,
    createdAt: now,
    updatedAt: now,
    schemaVersion: 1
  };
}

export function recordTaskFocusMinutes(task, minutes) {
  assertTask(task);
  if (!Number.isFinite(minutes) || minutes < 0)
    throw new RangeError("Focus minutes must be zero or greater.");
  const updated = structuredClone(task);
  updated.trackedMinutes = roundMinutes(updated.trackedMinutes + minutes);
  if (updated.status === "inbox" || updated.status === "planned") updated.status = "in_progress";
  updated.updatedAt = new Date().toISOString();
  return updated;
}

export function completeTask(task) {
  assertTask(task);
  const completed = structuredClone(task);
  completed.status = "completed";
  completed.completedAt = new Date().toISOString();
  completed.updatedAt = completed.completedAt;
  return completed;
}

export function archiveTask(task) {
  assertTask(task);
  const archived = structuredClone(task);
  archived.status = "archived";
  archived.archivedAt = new Date().toISOString();
  archived.updatedAt = archived.archivedAt;
  return archived;
}

export function createPlannedFocusBlock({
  id,
  userId,
  taskId,
  startsAt,
  endsAt,
  timezone = "UTC"
}) {
  requireText(id, "focus block id");
  requireText(userId, "user id");
  requireText(taskId, "task id");
  const start = parseTimestamp(startsAt, "startsAt");
  const end = parseTimestamp(endsAt, "endsAt");
  if (Date.parse(end) <= Date.parse(start))
    throw new RangeError("Focus block must end after it starts.");
  validateTimezone(timezone);

  return {
    id,
    userId,
    taskId,
    startsAt: start,
    endsAt: end,
    timezone,
    status: "planned",
    createdAt: new Date().toISOString(),
    schemaVersion: 1
  };
}

function assertTask(task) {
  if (!task || typeof task !== "object" || !task.id || !TASK_STATUSES.has(task.status)) {
    throw new TypeError("A valid task is required.");
  }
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

function validateTimezone(timezone) {
  if (typeof timezone !== "string" || timezone.trim() === "")
    throw new TypeError("Timezone is required.");
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format();
  } catch {
    throw new RangeError("Timezone is invalid.");
  }
}

function uniqueStrings(values) {
  if (!Array.isArray(values)) throw new TypeError("Labels must be an array.");
  return [
    ...new Set(
      values
        .map(String)
        .map((value) => value.trim())
        .filter(Boolean)
    )
  ];
}

function roundMinutes(value) {
  return Math.round(value * 100) / 100;
}
