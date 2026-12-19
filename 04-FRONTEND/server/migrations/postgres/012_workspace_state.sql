-- v12: synced workspace preferences (daily focus goal, study method, intention queue)
CREATE TABLE IF NOT EXISTS user_workspace_prefs (
  user_id             TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  focus_goal_minutes  INTEGER NOT NULL DEFAULT 60,
  preferred_method_id TEXT NOT NULL DEFAULT 'pomodoro',
  tasks_json          TEXT NOT NULL DEFAULT '[]',
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
