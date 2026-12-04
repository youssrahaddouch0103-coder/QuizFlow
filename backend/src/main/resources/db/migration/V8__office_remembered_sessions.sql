CREATE TABLE office_remembered_sessions (
    proof_hash VARCHAR(64) PRIMARY KEY,
    teacher_id BIGINT NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    auth_version BIGINT NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX ix_office_remembered_sessions_expiry ON office_remembered_sessions (expires_at);
