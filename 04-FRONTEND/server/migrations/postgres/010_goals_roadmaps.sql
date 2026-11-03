-- =============================================================================
-- Migration 010: Goals + roadmaps + milestones
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS goals (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title       TEXT NOT NULL,
    description TEXT,
    category    TEXT,
    target_date TEXT,
    priority    INTEGER NOT NULL DEFAULT 1 CHECK (priority IN (1, 2, 3)),
    status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed', 'abandoned')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_goals_user_status ON goals (user_id, status);
CREATE INDEX IF NOT EXISTS idx_goals_user_created ON goals (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS roadmaps (
    id         TEXT PRIMARY KEY,
    goal_id    TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
    version    INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(goal_id, version)
);
CREATE INDEX IF NOT EXISTS idx_roadmaps_goal_id ON roadmaps (goal_id);
CREATE INDEX IF NOT EXISTS idx_roadmaps_status ON roadmaps (version);

CREATE TABLE IF NOT EXISTS roadmap_nodes (
    id                       TEXT PRIMARY KEY,
    roadmap_id               TEXT NOT NULL REFERENCES roadmaps(id) ON DELETE CASCADE,
    parent_id                TEXT REFERENCES roadmap_nodes(id) ON DELETE SET NULL,
    title                    TEXT NOT NULL,
    description              TEXT,
    sort_order               INTEGER NOT NULL DEFAULT 0,
    status                   TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed', 'blocked')),
    estimated_effort_minutes INTEGER CHECK (estimated_effort_minutes IS NULL OR (estimated_effort_minutes >= 0 AND estimated_effort_minutes <= 10080)),
    completed_at             TIMESTAMPTZ,
    created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_roadmap_nodes_roadmap ON roadmap_nodes (roadmap_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_roadmap_nodes_parent ON roadmap_nodes (parent_id);

CREATE TABLE IF NOT EXISTS roadmap_dependencies (
    id                 TEXT PRIMARY KEY,
    node_id            TEXT NOT NULL REFERENCES roadmap_nodes(id) ON DELETE CASCADE,
    depends_on_node_id TEXT NOT NULL REFERENCES roadmap_nodes(id) ON DELETE CASCADE,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(node_id, depends_on_node_id),
    CHECK(node_id <> depends_on_node_id)
);
CREATE INDEX IF NOT EXISTS idx_roadmap_deps_node ON roadmap_dependencies (node_id);
CREATE INDEX IF NOT EXISTS idx_roadmap_deps_depends_on ON roadmap_dependencies (depends_on_node_id);

CREATE TABLE IF NOT EXISTS milestones (
    id           TEXT PRIMARY KEY,
    roadmap_id   TEXT NOT NULL REFERENCES roadmaps(id) ON DELETE CASCADE,
    title        TEXT NOT NULL,
    node_id      TEXT REFERENCES roadmap_nodes(id) ON DELETE SET NULL,
    sort_order   INTEGER NOT NULL DEFAULT 0,
    completed_at TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_milestones_roadmap ON milestones (roadmap_id, sort_order);

COMMIT;