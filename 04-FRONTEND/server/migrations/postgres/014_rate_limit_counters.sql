BEGIN;

-- Shared fixed-window rate-limit counters (FF_RATE_LIMIT_STORE=postgres).
CREATE TABLE IF NOT EXISTS rate_limit_counters (
    bucket_key   TEXT NOT NULL,
    window_start BIGINT NOT NULL,
    count        INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (bucket_key, window_start)
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_counters_window ON rate_limit_counters (window_start);

COMMIT;
