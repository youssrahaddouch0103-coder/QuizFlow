-- Public multilingue : traductions déjà faites, pour ne traduire qu'une fois un même texte dans une langue.
CREATE TABLE text_translations (
    source_hash CHAR(64)      NOT NULL,  -- SHA-256 du texte d'origine
    language    VARCHAR(5)    NOT NULL,
    text        VARCHAR(2000) NOT NULL,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT now(),
    PRIMARY KEY (source_hash, language)
);
