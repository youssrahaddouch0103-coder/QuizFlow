# Contrat front / back

Ce fichier est la référence commune. Toute modification d'une route ou d'un message se discute à deux **avant** d'être codée.
Les types TypeScript correspondants sont dans `frontend/src/api/types.ts`, les DTO Java dans `backend/.../*Dtos.java`.

## Erreurs

Toutes les erreurs ont la même forme :

```json
{ "code": "PSEUDO_TAKEN", "message": "Ce pseudo est déjà pris dans cette session", "details": null }
```

| Code HTTP | `code` | Quand |
|---|---|---|
| 400 | `VALIDATION_ERROR` | champs invalides (`details` liste les champs) |
| 400 | `INVALID_PSEUDO`, `INVALID_CHOICE` | pseudo vide ou trop long ; choix inconnu ou plusieurs choix en mode UNIQUE |
| 401 | `UNAUTHORIZED`, `BAD_CREDENTIALS`, `INVALID_TOKEN` | pas connecté ; mauvais mot de passe ; jeton étudiant invalide |
| 404 | `ACTIVITY_NOT_FOUND`, `SESSION_NOT_FOUND` | introuvable (ou appartient à un autre enseignant) |
| 409 | `INVALID_STATE` | action incompatible avec l'état de la session |
| 409 | `ACTIVITY_LOCKED`, `ACTIVITY_ARCHIVED`, `ACTIVITY_NOT_READY` | règles R1 et cycle de vie de l'activité |
| 409 | `PSEUDO_TAKEN`, `ALREADY_ANSWERED`, `QUESTION_CLOSED`, `NO_MORE_QUESTIONS`, `EMAIL_TAKEN`, `RESULTS_NOT_READY` | règles métier |
| 502 / 503 | `AI_ERROR`, `AI_BAD_RESPONSE`, `AI_UNAVAILABLE` | service IA en échec ou arrêté |

## API REST

Les routes `/api/**` exigent `Authorization: Bearer <jwt>`, sauf `/api/auth/register`, `/api/auth/login`, les POST `/api/auth/email/verify` et `/api/auth/email/resend`, et `/api/public/**`.
Documentation interactive générée : http://localhost:8081/swagger-ui.html

### Authentification enseignant

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| POST | `/api/auth/register` | `{ email, password (8+ ; maximum 72 octets UTF-8), displayName }` | 202 `{ challengeId, expiresAt, resendAvailableAt, message }` |
| POST | `/api/auth/email/verify` | `{ challengeId, code }` (6 chiffres) | 200 `{ token, teacher }` |
| POST | `/api/auth/email/resend` | `{ challengeId }` | 202 `{ challengeId, expiresAt, resendAvailableAt, message }` |
| POST | `/api/auth/login` | `{ email, password }` | `{ token, teacher }` |
| GET | `/api/auth/me` | — | `{ id, email, displayName }` |
| POST | `/api/auth/google/challenge` | `{}` | 200 `{ clientId, nonce }` et cookie de défi, ou 204 si Google est désactivé |
| POST | `/api/auth/google/session` | `{ credential }` avec le cookie de défi | 200 `{ token, teacher }` |

Les deux routes Google sont publiques et acceptent uniquement du JSON. Le défi est valable 5 minutes et est consommé après ouverture de la session. Une adresse Gmail ou Google Workspace dont Google confirme la propriété est automatiquement associée au compte QuizFlow existant de même adresse. Le mot de passe QuizFlow existant est conservé. Un compte déjà associé à une autre identité Google refuse toute nouvelle association. Un compte Google déjà associé est reconnu par son identifiant Google.

Erreurs Google : `401 GOOGLE_CREDENTIAL_INVALID` (jeton ou défi invalide), `409 GOOGLE_ALREADY_LINKED` (compte QuizFlow déjà associé à une autre identité Google), `400 GOOGLE_EMAIL_UNSUPPORTED` (adresse non vérifiable pour la création ou l'association automatique), `429 VERIFICATION_RATE_LIMITED` et `503 GOOGLE_UNAVAILABLE`.

L'inscription ne crée pas de compte actif et ne délivre aucun JWT avant confirmation.
`challengeId` est un UUID aléatoire ; `expiresAt` et `resendAvailableAt` sont des dates UTC ISO 8601.
Le code est envoyé uniquement par email, jamais dans une réponse API ou une URL.
Le message d'attente est « Vérifiez votre boîte mail pour confirmer votre inscription. ».
Une adresse déjà utilisée reçoit la même forme de réponse avec un identifiant sans effet ;
aucune inscription existante n'est révélée ni remplacée. Conserver l'identifiant reçu initialement
pour le renvoi. Les anciens comptes restent utilisables sans être déclarés vérifiés.

| HTTP | Code | Message |
|---|---|---|
| 400 | `INVALID_VERIFICATION_CODE` | Ce code est incorrect ou a expiré. |
| 429 | `VERIFICATION_RATE_LIMITED` | Trop de tentatives. Réessayez plus tard. |
| 429 | `VERIFICATION_RESEND_TOO_SOON` | Patientez avant de demander un nouveau code. |
| 503 | `EMAIL_DELIVERY_UNAVAILABLE` | L’envoi est momentanément indisponible. Réessayez plus tard. |

Paramètres initiaux : validité 10 minutes, 5 erreurs par code, renvoi après 60 secondes,
5 demandes d'envoi par email et par heure, 25 vérifications par email/challenge et par heure,
60 requêtes par origine réseau et par minute. Les quotas persistants survivent aux erreurs
et aux redémarrages. Un renvoi invalide l'ancien code sans effacer les quotas cumulés.
Les inscriptions en attente sont conservées au maximum 24 heures (nettoyage périodique).
La validité est contrôlée à chaque opération, indépendamment du nettoyage.

**Lot backend uniquement : ne pas déployer avec le formulaire React ou le script smoke actuels,
qui attendent encore un JWT dès l'inscription.** Voir `docs/EMAIL_VERIFICATION.md` pour la configuration.

### Compte enseignant (réglages)

Toutes les routes exigent le JWT. Celles qui modifient le compte renvoient `AuthResponse`
(`{ token, teacher }`) : le client remplace son jeton par le nouveau.

| Méthode | Chemin | Corps | Réponse |
|---|---|---|---|
| GET | `/api/account` | — | `AccountView` : `id`, `email`, `displayName`, `createdAt`, `passwordSet`, `googleLinked`, `stats { activities, sessions, participants }` |
| PATCH | `/api/account/name` | `{ displayName }` (1 à 100 caractères) | `AuthResponse` |
| POST | `/api/account/password` | `{ currentPassword, newPassword }` (8 à 100 caractères) | `AuthResponse` |
| POST | `/api/account/logout-others` | — | `AuthResponse` |

- `currentPassword` est obligatoire sauf si `passwordSet` vaut `false` (compte créé avec Google,
  dont le mot de passe aléatoire n'est connu de personne). Erreurs : `WRONG_PASSWORD`, `SAME_PASSWORD` (400).
  Au plus 10 tentatives par compte et par quart d'heure.
- Le changement de mot de passe et `logout-others` incrémentent `auth_version` : tous les jetons déjà émis
  (navigateurs, PowerPoint, Teams, Google Meet, sessions Office mémorisées) deviennent invalides ;
  seul le jeton renvoyé reste valable.
- `stats.sessions` compte les sessions terminées ; `stats.participants` tous les participants de ces sessions.

### Aide de la page d'accueil (public)

`POST /api/public/help` — `{ question (3 à 300 caractères), language: "fr" | "en" | "ar" }` →
`{ answer, found, model }`. Le service IA (`POST /v1/help`) répond uniquement à partir du guide
`ai-service/app/guide.md` ; `found` vaut `false` si le guide ne contient pas la réponse.
Au plus 20 questions par adresse réseau et par tranche de 10 minutes.

### Activités (MongoDB)

| Méthode | Route | Effet |
|---|---|---|
| GET | `/api/activities?status=PRETE` | liste (filtre facultatif) |
| GET | `/api/activities/{id}` | détail |
| POST | `/api/activities` | création ; statut calculé : `PRETE` si les règles W2 sont respectées, sinon `BROUILLON` |
| PUT | `/api/activities/{id}` | modification (refusée si verrouillée ou archivée) |
| DELETE | `/api/activities/{id}` | suppression (refusée si verrouillée) |
| POST | `/api/activities/{id}/duplicate` | copie modifiable |
| POST | `/api/activities/{id}/archive` / `/restore` | archivage |

Corps de création / modification :

```json
{
  "type": "QUIZ",
  "title": "Les design patterns structurels",
  "description": "",
  "questions": [
    {
      "id": null,
      "text": "Quel pattern organise des objets en arborescence ?",
      "choiceMode": "UNIQUE",
      "choices": [
        { "id": null, "label": "Composite", "correct": true },
        { "id": null, "label": "Proxy", "correct": false }
      ]
    }
  ]
}
```

La réponse ajoute `id`, `status`, `locked` (R1), `errors` (règles W2 non respectées), `questionCount`, `createdAt`, `updatedAt`.

**Types de questions** (`kind`, absent = `CHOIX`) :

| `kind` | Question | `choices` | Réponse de l'étudiant |
|---|---|---|---|
| `CHOIX` | choix unique ou multiple (`choiceMode`) ; noté dans un quiz | 2 à 6 choix | `choiceIds` |
| `COURTE` | réponse courte, **quiz uniquement**, avec `expectedAnswer` ; corrigée par l'IA à la fermeture (JUSTE / PARTIEL / FAUX) | aucun | `text` (200 caractères maximum) |
| `NUAGE` | nuage de mots | aucun | `text` (40 caractères maximum) |
| `TEXTE` | texte libre | aucun | `text` (500 caractères maximum) |
| `NOTE` | note de 1 à 5 | aucun | `value` |
| `CLASSEMENT` | classement par ordre de préférence | 2 à 6 éléments, sans bonne réponse | `choiceIds` dans l'ordre choisi (tous les éléments) |
| `QR` | questions du public | aucun | contributions + votes (voir plus bas) |
| `IDEES` | idées | aucun | contributions + votes |

Champs facultatifs d'une question : `expectedAnswer` (réponse courte) et `explanation` (question notée d'un quiz :
explication montrée dans la révision de fin de quiz ; sans elle, l'IA en écrit une).

**Images** : `imageId` facultatif sur une question (tous les types) et sur un choix (questions `CHOIX`).
Un identifiant qui n'est pas une image de l'enseignant est ignoré. Il est renvoyé partout où la question
est affichée : `QuestionLive`, `ChoiceLive`, `QuestionResult`, `ChoiceResult`, `ReviewItem`.

| Méthode | Route | Effet |
|---|---|---|
| POST | `/api/images` (multipart, champ `file`) | enregistre une image PNG, JPEG, GIF ou WebP (3 Mo maximum, format vérifié sur les octets, SVG refusé) → `201 { id }` |
| GET | `/api/public/images/{id}` | l'image, sans compte (cache d'un an : une image ne change jamais) |

Le navigateur réduit l'image (1600 px au plus) et la réencode avant l'envoi.

### IA

| Méthode | Route | Corps | Réponse |
|---|---|---|---|
| POST | `/api/ai/questions` | `{ text (50–20 000 car.), type, count (1–10), language, difficulty }` | `{ questions: [{ text, choiceMode, choices: [{ label, correct }], explanation }], model }` |

Les questions générées ne sont **pas** enregistrées : l'enseignant les relit dans l'éditeur (W7).

### Sessions (enseignant)

| Méthode | Route | Transition |
|---|---|---|
| GET | `/api/sessions?scope=active\|finished` | liste / historique |
| POST | `/api/sessions` `{ activityId }` | lancer → `EN_ATTENTE` (code de 6 caractères) |
| GET | `/api/sessions/{id}` | état complet (sert aussi à reprendre après déconnexion) |
| POST | `/api/sessions/{id}/start` | `EN_ATTENTE` → `QUESTION_OUVERTE` (question 1) |
| POST | `/api/sessions/{id}/questions/close` | `QUESTION_OUVERTE` → `QUESTION_FERMEE` |
| POST | `/api/sessions/{id}/questions/next` | `QUESTION_FERMEE` → `QUESTION_OUVERTE` (question suivante) |
| POST | `/api/sessions/{id}/end` | → `TERMINEE`, calcule scores et statistiques, renvoie les résultats |
| POST | `/api/sessions/{id}/cancel` | `EN_ATTENTE` → `ANNULEE` |
| GET | `/api/sessions/{id}/results` | résultats d'une session terminée |
| GET | `/api/sessions/{id}/translation?lang=fr` | **Public multilingue** : question en cours, idées / questions du public (toutes) et textes libres traduits pour l'animateur → `TranslationView` |
| GET | `/api/sessions/{id}/export?lang=fr&tz=Africa/Casablanca` | classeur Excel (.xlsx) : Résumé, Participants (quiz : rang, score et réponse de chacun, en vert / orange / rouge) et Questions (réussite, bonne réponse, répartition). Un sondage n'a pas de feuille Participants : ses réponses restent anonymes. `lang` : fr, en ou ar (feuilles de droite à gauche) |
| POST | `/api/sessions/{id}/contributions/{contributionId}` `{ done?, hidden? }` | Q&A et idées : marquer comme traitée ou masquer ; renvoie les statistiques à jour |
| POST | `/api/sessions/{id}/ideas/synthesis?lang=fr` | **Intelligence collective** (question `IDEES` en cours) : l'IA regroupe les idées proches en nouvelles propositions votables (`sourceCount` = nombre d'idées regroupées ; les idées d'origine ont `mergedInto` et ne sont plus proposées au vote) et écrit un résumé (`synthesis`, aussi envoyé aux téléphones). Renvoie les statistiques à jour ; 409 `NOT_ENOUGH_IDEAS` s'il y a moins de 2 idées |

### Étudiants (public, sans compte)

Le jeton reçu au `join` est envoyé dans l'en-tête `X-Participant-Token`.

| Méthode | Route | Réponse |
|---|---|---|
| GET | `/api/public/config` | `{ publicUrl }` (URL utilisée dans le QR code) |
| GET | `/api/public/sessions/{code}` | `{ code, title, type, state }` (404 si aucune session active) |
| POST | `/api/public/sessions/{code}/join` `{ pseudo }` | 201 `{ participantId, pseudo, token }` |
| GET | `/api/public/sessions/{code}/state` | état complet de l'écran étudiant (question, déjà répondu, correction, résultat final) |
| POST | `/api/public/sessions/{code}/answers` `{ questionId, choiceIds?, text?, value? }` | 201 `{ accepted: true }` (champ selon le type de question) |
| GET | `/api/public/sessions/{code}/translation?lang=en` | **Public multilingue** (en-tête `X-Participant-Token`) : la question en cours, ses réponses proposées, les idées / questions du public visibles et la synthèse, traduites → `{ questionId, lang, text, choices: {id: texte}, contributions: {id: texte}, texts: {}, synthesis }`. Un même texte n'est traduit qu'une fois par langue (cache `text_translations`) ; si l'IA est indisponible, le texte d'origine est renvoyé |
| GET | `/api/public/sessions/{code}/review?lang=fr` | révision de fin de quiz : `{ title, items: [{ questionId, position, text, kind, myAnswer, correctAnswer, status, feedback, explanation }] }` ; `status` : `JUSTE`, `PARTIEL`, `FAUX` ou `SANS_REPONSE` ; questions ratées d'abord (409 avant la fin du quiz) |
| POST | `/api/public/sessions/{code}/contributions` `{ questionId, text }` | 201 `{ id, text, votes, done, hidden }` (Q&A et idées, 10 par étudiant et par question) |
| POST | `/api/public/sessions/{code}/contributions/{id}/vote` | `{ voted }` : un second appel retire le vote ; pas de vote pour sa propre contribution |

## WebSocket (STOMP)

Connexion : `ws://<hôte>/ws`. L'enseignant ajoute l'en-tête STOMP `Authorization: Bearer <jwt>` au CONNECT.
Les clients ne publient rien : toutes les actions passent par l'API REST.

Chaque message a la forme `{ "type": "...", "payload": { ... }, "at": "2026-11-05T10:00:00Z" }`.

| Canal | Type | Payload |
|---|---|---|
| `/topic/sessions/{code}` | `QUESTION_OPENED` | `{ id, index, total, text, kind, choiceMode, choices: [{ id, label }] }` (jamais la bonne réponse) |
| | `QUESTION_CLOSED` | `{ questionId, correctChoiceIds, distribution: { choiceId: n }, answerCount, expectedAnswer }` |
| | `ANSWERS_GRADED` | `{ questionId }` : réponses courtes corrigées → l'étudiant relit son état (`myVerdict`, `myFeedback`) |
| | `SESSION_ENDED` | `{ code }` → l'étudiant relit son état pour obtenir son score |
| | `SESSION_CANCELLED` | `{ code }` |
| | `CONTRIBUTIONS` | `{ questionId, contributions: [{ id, text, votes, done }] }` (Q&A et idées, sans les contributions masquées ni les pseudos) |
| `/topic/sessions/{code}/teacher` (propriétaire uniquement) | `PARTICIPANT_JOINED` | `{ pseudo, participantCount }` |
| | `ANSWER_STATS` | `{ questionId, kind, answerCount, participantCount, distribution, words, texts, rating, ranking, contributions, graded }` (champs remplis selon le type ; `graded` : réponses courtes regroupées `{ text, count, verdict }`) |
| | `SESSION_RESULTS` | même objet que `GET /results` |

**Règle de reconnexion** : à chaque (re)connexion, le client relit l'état par l'API REST, car des messages ont pu être perdus pendant la coupure.
