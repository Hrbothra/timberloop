/**
 * Focus Forge — Focus Session Queries
 */

export const sessionQueries = Object.freeze({
  async create(client, s) {
    const text = `
      INSERT INTO focus_sessions (
        id, user_id, task_id, mode, phase, status, outcome, failure_reason,
        started_at, ended_at, last_active_at, paused_at,
        active_focus_seconds, paused_seconds, pause_count, requested_focus_seconds,
        timer, policy, reward_eligible, server_authoritative, schema_version
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8,
        $9, $10, $11, $12,
        $13, $14, $15, $16,
        $17, $18, $19, $20, $21
      )
      RETURNING *
    `;
    const values = [
      s.id,
      s.userId,
      s.taskId,
      s.mode ?? "pomodoro",
      s.phase ?? "focus",
      s.status ?? "running",
      s.outcome ?? null,
      s.failureReason ?? null,
      s.startedAt,
      s.endedAt ?? null,
      s.lastActiveAt,
      s.pausedAt ?? null,
      s.activeFocusSeconds ?? 0,
      s.pausedSeconds ?? 0,
      s.pauseCount ?? 0,
      s.requestedFocusSeconds,
      JSON.stringify(s.timer ?? {}),
      JSON.stringify(s.policy ?? {}),
      s.rewardEligible ?? false,
      s.serverAuthoritative ?? true,
      s.schemaVersion ?? 1
    ];
    const res = await client.query(text, values);
    return res.rows[0];
  },

  async findById(client, id, userId) {
    const text = `
      SELECT * FROM focus_sessions
      WHERE id = $1 AND user_id = $2
      LIMIT 1
    `;
    const res = await client.query(text, [id, userId]);
    return res.rows[0] ?? null;
  },

  async findByIdAnyUser(client, id) {
    const text = `
      SELECT * FROM focus_sessions
      WHERE id = $1
      LIMIT 1
    `;
    const res = await client.query(text, [id]);
    return res.rows[0] ?? null;
  },

  async findForUpdate(client, id, userId) {
    const text = `
      SELECT * FROM focus_sessions
      WHERE id = $1 AND user_id = $2
      FOR UPDATE
    `;
    const res = await client.query(text, [id, userId]);
    return res.rows[0] ?? null;
  },

  async update(client, id, userId, fields) {
    const text = `
      UPDATE focus_sessions
      SET
        status = COALESCE($3, status),
        outcome = COALESCE($4, outcome),
        failure_reason = COALESCE($5, failure_reason),
        ended_at = COALESCE($6, ended_at),
        last_active_at = COALESCE($7, last_active_at),
        paused_at = $8,
        active_focus_seconds = COALESCE($9, active_focus_seconds),
        paused_seconds = COALESCE($10, paused_seconds),
        pause_count = COALESCE($11, pause_count),
        reward_eligible = COALESCE($12, reward_eligible),
        updated_at = NOW()
      WHERE id = $1 AND user_id = $2
      RETURNING *
    `;
    const values = [
      id,
      userId,
      fields.status ?? null,
      fields.outcome ?? null,
      fields.failureReason ?? null,
      fields.endedAt ?? null,
      fields.lastActiveAt ?? null,
      fields.pausedAt ?? null,
      fields.activeFocusSeconds ?? null,
      fields.pausedSeconds ?? null,
      fields.pauseCount ?? null,
      fields.rewardEligible ?? null
    ];
    const res = await client.query(text, values);
    return res.rows[0] ?? null;
  },

  async listByUser(client, userId, { limit = 20, offset = 0, status = null } = {}) {
    let text = `
      SELECT * FROM focus_sessions
      WHERE user_id = $1
    `;
    const values = [userId];

    if (status) {
      values.push(status);
      text += ` AND status = $${values.length}`;
    }

    values.push(Math.max(1, Math.min(100, limit)));
    text += ` ORDER BY started_at DESC LIMIT $${values.length}`;

    values.push(Math.max(0, offset));
    text += ` OFFSET $${values.length}`;

    const res = await client.query(text, values);
    return res.rows;
  }
});
