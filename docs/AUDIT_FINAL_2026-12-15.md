# Vérification finale — 15 décembre 2026

Référence : audit PPTX du 13 décembre, révision bed61b9. Cette vérification porte sur le code local du port 3001, plus récent. Elle ne constitue pas une certification de sécurité ni une validation de l’hébergement public.

## Corrections apportées

- Pied de page blanc en mode normal ; thème nuit conservé. Logo officiel recoloré dans les verts olive/pistache, bleu et jaune conservés.
- Sondage « Décider ensemble » : propositions et votes existants, puis confirmation humaine dans les résultats d’une session terminée. Choix ou idée obligatoirement voté. Décision obligatoire, action, responsable et échéance facultatifs, instant de confirmation, animateur et photographie complète du vote conservés en PostgreSQL. Une confirmation ne peut pas être écrasée. Export du plan en JSON. Aucun texte ni vote d’origine modifié.
- Contrôle de propriété de session, contrôle de fin du vote, verrou transactionnel et unicité par question contre les confirmations concurrentes.
- WebSocket limité aux origines configurées pour le site ; limites de message, de tampon et de délai d’envoi. Le contrôle du canal animateur existant reste actif.
- Profil `prod` : refus des secrets de développement, clés trop courtes, emails en mode journal, URL sans HTTPS, origine CORS différente et MongoDB sans authentification.
- Compose de production : activation du profil, SMTP réel obligatoire, authentification MongoDB, rotation des journaux. Seuls les ports du proxy HTTPS sont publiés ; bases et IA restent internes.
- Documentation OpenAPI désactivée en production, détails de santé et traces d’erreur non exposés.
- Script `sh deploy/backup.sh` : sauvegardes PostgreSQL et MongoDB ; fichiers partiels séparés et sauvegardes exclues de Git.

## Exploitation et migration

Le fichier de référence est `docker-compose.prod.yml`. Le profil `prod` doit être activé sur tout autre hébergement. Utiliser des secrets aléatoires distincts (au moins 32 caractères pour JWT/IA/HMAC, 16 pour PostgreSQL). Pour les mots de passe interpolés dans les URI PostgreSQL IA/MongoDB, utiliser des chaînes aléatoires hexadécimales ou encoder les caractères réservés. Configurer `MONGO_PASSWORD`, les variables SMTP, `PUBLIC_URL` et `CORS_ORIGINS` avant le démarrage. Ne jamais copier les valeurs locales dans Git.

**MongoDB existant** : les variables `MONGO_INITDB_ROOT_*` créent le compte uniquement sur un volume neuf. Pour un volume déjà initialisé, sauvegarder puis créer un utilisateur administrateur via une session d’administration, avant d’activer l’authentification ; ou restaurer sur un nouveau volume authentifié. Ne pas supprimer les volumes pour contourner cette étape. Le démarrage refusé est préférable à une base exposée sans authentification.

Les migrations Flyway historiques restent inchangées ; `V14__session_decisions.sql` ajoute une table sans supprimer de données. Sauvegarder avant toute mise à jour. Pour revenir à une image précédente, conserver cette table additionnelle et les sauvegardes.

## Points qui restent à valider avant ouverture publique

1. Hébergeur permanent, domaine, DNS et HTTPS opérationnels. Aucun hébergement permanent n’a été provisionné dans ce travail.
2. Google OAuth : client et origines de production ; essai de connexion sur le vrai domaine. SMTP : réception réelle, quota, SPF/DKIM/DMARC du domaine d’envoi selon le fournisseur.
3. PowerPoint, Teams et Meet : installation privée et publication en catalogue sont des étapes distinctes. Ne pas annoncer une disponibilité publique en magasin tant qu’elle n’est pas validée. Faire un essai réel avec comptes externes et ordinateur/téléphone hors réseau local.
4. Tests de charge et surveillance sur le serveur cible. Le broker STOMP est en mémoire : conserver une seule instance backend pour le pilote. Ne pas multiplier les instances sans broker partagé et stratégie de coordination des sessions.
5. Planifier une sauvegarde quotidienne, une copie chiffrée hors serveur, une rétention et un exercice de restauration sur des bases isolées. Le script seul ne garantit ni sauvegarde planifiée ni restauration réussie.
6. Alertes sur indisponibilité, erreurs, mémoire/disque et quotas SMTP/IA, avec une personne responsable. Ce suivi dépend de l’hébergement choisi.
7. Relecture des informations de confidentialité, conservation/suppression des données et consentement à l’envoi de contenu au fournisseur IA réellement activé. Le travail n’a pas activé un nouveau fournisseur.
8. La synthèse IA des idées conserve les sources mais le parcours historique de regroupement automatique ne dispose pas encore d’un écran d’approbation/annulation complet. Pour une décision sensible, voter sur les propositions originales ou un sondage à choix validé par l’animateur.

## Résultats des contrôles

- Backend : 107 tests recensés, 88 exécutés sans échec et 19 tests ignorés par Testcontainers, qui ne reconnaissait pas Docker via Java. Contrôles décision/production également exécutés séparément avec succès.
- IA : 5 tests de configuration production réussis, sans appel externe.
- Frontend : compilation TypeScript/Vite réussie. Routeur 7.18.7, image-size 2.3.0 et correctifs compatibles des outils de développement ; analyse npm finale : zéro vulnérabilité connue sur 226 paquets. Les dépendances Java/Python et images Docker ne sont pas couvertes par npm.
- Générateurs : trois téléchargements d’installation produits, structures PowerPoint/Teams/Meet vérifiées.
- Recette Docker isolée : 50, 100 et 300 connexions STOMP, entrées, réponses et votes exacts. Durée du parcours complet par palier : 44,32 s / 63,01 s / 144,40 s. Ce ne sont pas des latences par requête ni une certification du futur serveur.
- Pour chaque palier : décision conservant 50/100/300 voix, photographie du vote cohérente, relecture persistée, seconde confirmation refusée (409), accès sans authentification refusé (401). Origine WebSocket étrangère refusée (403).
- Migration V14 appliquée en recette et sur 3001. API accessible, navigation accueil/connexion et rendu logo/fond blanc vérifiés.
- Compose production validé avec des valeurs fictives : profil prod, SMTP réel et ports des services internes privés. Syntaxe du script de sauvegarde vérifiée.
- Sauvegarde PostgreSQL et ancien programme 3001 conservés localement avant mise à jour. La restauration complète et la copie hors serveur restent à exercer.

Une compilation réussie, une analyse npm et une charge locale ne prouvent pas l’absence de toute vulnérabilité. Prévoir aussi une analyse des dépendances Java/Python et des images dans la chaîne de déploiement.
