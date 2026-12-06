-- Réponse courte corrigée par l'IA : verdict (JUSTE, PARTIEL, FAUX) et commentaire montré à l'étudiant.
ALTER TABLE answers ADD COLUMN verdict VARCHAR(10);
ALTER TABLE answers ADD COLUMN feedback VARCHAR(400);

-- Révision de fin de quiz : explications générées par l'IA, gardées pour ne pas les redemander
-- à chaque étudiant (une par question et par langue).
CREATE TABLE question_explanations (
    session_id  UUID          NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
    question_id VARCHAR(64)   NOT NULL,
    language    VARCHAR(5)    NOT NULL,
    explanation VARCHAR(1000) NOT NULL,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    PRIMARY KEY (session_id, question_id, language)
);
