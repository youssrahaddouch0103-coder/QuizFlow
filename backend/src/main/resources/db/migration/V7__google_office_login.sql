CREATE TABLE google_office_login_codes (
    code_hash VARCHAR(64) PRIMARY KEY,
    teacher_id BIGINT NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX ix_google_office_login_codes_expiry ON google_office_login_codes (expires_at);
