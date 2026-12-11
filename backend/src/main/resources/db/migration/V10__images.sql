-- Images des questions et des réponses (les activités, dans MongoDB, ne gardent que l'identifiant).
CREATE TABLE images (
    id           UUID PRIMARY KEY,
    teacher_id   BIGINT      NOT NULL REFERENCES teachers (id) ON DELETE CASCADE,
    content_type VARCHAR(30) NOT NULL,
    size_bytes   INTEGER     NOT NULL,
    data         BYTEA       NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX images_teacher_idx ON images (teacher_id);
