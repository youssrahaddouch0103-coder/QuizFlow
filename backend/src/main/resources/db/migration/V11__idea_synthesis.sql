-- Intelligence collective : l'IA regroupe les idées proches en nouvelles propositions, soumises au vote.

-- Une idée issue d'une synthèse n'a pas d'auteur.
ALTER TABLE contributions ALTER COLUMN participant_id DROP NOT NULL;
-- Idée regroupée dans une proposition de synthèse (elle n'est plus proposée au vote).
ALTER TABLE contributions ADD COLUMN merged_into UUID;
-- Proposition de synthèse : nombre d'idées d'origine qu'elle regroupe (NULL pour une idée d'étudiant).
ALTER TABLE contributions ADD COLUMN source_count INTEGER;

-- Résumé de la dernière synthèse d'une question « Idées ».
CREATE TABLE idea_syntheses (
    session_id  UUID          NOT NULL REFERENCES sessions (id) ON DELETE CASCADE,
    question_id VARCHAR(64)   NOT NULL,
    summary     VARCHAR(2000) NOT NULL,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    PRIMARY KEY (session_id, question_id)
);
