-- Réglages du compte : savoir si l'enseignant connaît son mot de passe.
-- Un compte créé avec Google reçoit un mot de passe aléatoire : il peut alors en définir un sans fournir l'ancien.
ALTER TABLE teachers ADD COLUMN password_set BOOLEAN NOT NULL DEFAULT TRUE;
