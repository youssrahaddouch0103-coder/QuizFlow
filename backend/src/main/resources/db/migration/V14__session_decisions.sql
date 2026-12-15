-- A confirmed decision is append-only and keeps a server-generated voting snapshot.
CREATE TABLE session_decisions (
 id uuid PRIMARY KEY,
 session_id uuid NOT NULL REFERENCES sessions(id),
 question_id varchar(255) NOT NULL,
 option_id varchar(255) NOT NULL,
 option_label text NOT NULL,
 votes integer NOT NULL CHECK (votes >= 0),
 voting_snapshot text NOT NULL,
 decision varchar(1000) NOT NULL,
 action varchar(1000),
 responsible varchar(120),
 due_date date,
 confirmed_at timestamptz NOT NULL,
 confirmed_by bigint NOT NULL,
 UNIQUE(session_id, question_id)
);
