# Rapport d’audit et d’avancement — Atelier Vecteur

**État vérifié le 1er décembre 2026** · dépôt `ASALA77722/Cr-ateur-de-site` · branche de travail `arena/16327125-cr-ateur-de-site`.

> Ce rapport décrit le dépôt et les vérifications réellement effectuées. Il ne certifie ni conformité juridique, ni sécurité de production, ni disponibilité commerciale. La demande de transformer le produit en SaaS complet n’est **pas terminée** : plusieurs grands modules restent absents.

## 1. Audit du socle existant

Le projet est une application React 19 / TypeScript / Vite, avec serveur Express et base SQLite (`node:sqlite`, Node >= 22.5). Il existe une version statique GitHub Pages et une application serveur distincte; le bundle statique ne peut pas exécuter les API Express.

Fonctions déjà présentes avant cette série : vitrine, modèles de sites, configurateur multi-étapes et aperçu, prix indicatif, sauvegarde de configurations, demandes de devis, commandes et statuts de projet, authentification client/admin, espace client, catalogue administrable, dépôt de fichiers, notifications conditionnelles, connecteurs de paiement préparés et sauvegarde Supabase facultative.

Points de risque et limites confirmés dans les fichiers de configuration/documents :
- Le service Render déclaré est sur offre gratuite et sans volume persistant défini. La base locale et les fichiers peuvent être perdus lors d’un redémarrage/déploiement.
- Les sauvegardes distantes Supabase sont inactives tant que `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` ne sont pas configurées. La restauration parcourt les pages de fichiers; un snapshot périodique n’est pas une base distante ni une garantie sans perte.
- Stripe et NOWPayments nécessitent des clés et des tests en mode adéquat; aucun compte/secret n’a été configuré ou utilisé ici.
- L’export JSON du compte exclut les binaires téléversés (leurs références peuvent apparaître dans les configurations). Les nouveaux téléversements sont servis par URL porteuse avec jeton aléatoire, hashé côté serveur; les répertoires ne sont plus servis en accès statique et les documents actifs sont forcés au téléchargement. Toute personne qui détient un tel lien peut toutefois ouvrir le fichier pendant sept jours; ensuite un propriétaire authentifié ou une démo publique active peut toujours y accéder. La révocation immédiate et la suppression des fichiers ne sont pas encore disponibles. Rétention, effacement, récupération du mot de passe, mentions légales et politique de confidentialité restent à finaliser.
- La tarification de prestations demeure configurable et indicative; un devis accepté et les modalités contractuelles restent à confirmer avant engagement.

## 2. Changements réalisés et intégrés à `main`

### CRM de contacts
- Table SQLite et index dédiés.
- API authentifiée de lecture/création/modification/suppression, validation des champs et filtrage par identifiant utilisateur.
- Interface responsive dans l’espace client : formulaire, statuts, notes, actualisation, modification et suppression confirmée, avec recherche texte et filtre par statut, origine du lead et prochaine date de relance (retards signalés dans l’interface, sans notification automatique).
- Périmètre volontairement limité à un carnet de contacts : pas de pipeline automatisé, relances, segmentation avancée ni synchronisation externe.

### Vue financière administrateur
- Agrégats calculés à partir du statut des commandes : encaissé, en attente, remboursements enregistrés et commandes payées. Le solde affiché déduit les remboursements enregistrés avant les dépenses saisies.
- Saisie manuelle et suppression de dépenses, stockées en centimes dans SQLite; export CSV admin UTF-8 pour les commandes et frais enregistrés, avec neutralisation des cellules textuelles de formule.
- L’interface qualifie le solde « après dépenses saisies » de montant brut, et avertit que frais non saisis, taxes, charges et revenus SaaS ne sont pas pris en compte. Les remboursements sont suivis au niveau du statut complet de la commande (pas de remboursement partiel chiffré). Ce n’est ni un compte de résultat ni un outil de comptabilité.

### Tâches internes de projets
- Table SQLite rattachée aux commandes; créer, lister, mettre à jour le statut et supprimer les tâches, avec échéances et validation des dates.
- Vue admin avec commande/client associés, échéances en retard mises en évidence et statuts « à faire / en cours / terminée ».
- Les tâches sont privées par défaut; l’administrateur peut choisir de partager une tâche au client associé à la commande, qui la voit alors dans son suivi. Le filtre serveur limite les tâches partagées au propriétaire de la commande.
- Pas de commentaires, dépendances, notifications ou gestion d’équipe.

### Export des données personnelles
- Endpoint authentifié fournissant un JSON de profil, configurations, devis, commandes, contacts CRM et historique.
- Réponse marquée `no-store`; aucun hash de mot de passe, identifiant de session ou identifiant de session Stripe n’est inclus.
- Bouton de téléchargement dans le profil client. Le JSON indique explicitement que les binaires des fichiers téléversés sont exclus; les métadonnées et références intégrées à une configuration peuvent rester dans l’export.

### Durcissement des paiements, sessions et requêtes publiques
- Limites de requêtes en mémoire par IP pour les tentatives login/admin, inscriptions et téléversements; en-têtes `RateLimit-*` et réponse 429 après seuil. Ces compteurs se réinitialisent au redémarrage et ne remplacent pas un WAF/limiteur distribué.
- Webhook Stripe : signature vérifiée, tolérance anti-rejeu de cinq minutes, prise en charge des signatures `v1` multiples lors d’une rotation de clé.
- Une commande n’est marquée payée que si Stripe indique une session Checkout achevée et payée en EUR, avec l’identifiant de session enregistré et le montant exact attendu. L’écriture est idempotente pour les retries.
- Après changement de mot de passe client, les autres sessions sont révoquées et la session courante conservée.
- Sept tests unitaires permanents couvrent les signatures webhook, le limiteur d’IP et le calcul du solde financier enregistré; exécutés dans la CI.

### Documentation et honnêteté produit
- README et rapport explicitent la séparation entre serveur et GitHub Pages, les dépendances de déploiement, les limites de la version statique et les modules non activés.
- Les hypothèses de tarification SaaS ne sont pas présentées comme des offres achetables.

## 3. Vérifications réellement exécutées

Réussis sur le code livré :
- `npm test` : 7 tests unitaires (3 cas de signature Stripe, 2 cas du limiteur d’IP, 2 cas de calcul financier).
- `npm run typecheck`.
- `npm run build` (bundle serveur et interface).
- `GITHUB_PAGES=true VITE_STATIC_HOST=true npm run build`.
- `git diff --check`.
- `npm audit` et `npm audit --omit=dev` : zéro vulnérabilité signalée dans l’arbre verrouillé au moment du contrôle; ce résultat n’est pas un audit de code/exécution.
- Tests HTTP avec bases temporaires isolées : CRUD CRM, migration de table CRM préexistante sans perte, validation/export des dates de relance et refus d’accès inter-comptes; accès financier réservé à l’admin, création/suppression de dépense, validation de date et calcul en centimes; export CSV admin vérifié avec BOM, formule neutralisée et montants; export JSON authentifié sans champs de secret et avec cache désactivé; révocation des sessions après changement de mot de passe; CRUD des tâches admin liées à une commande, refus d’accès non authentifié et vérification tâches partagées/privées côté propriétaire; téléversement servi via token valide, refus d’accès sans token/avec token invalide et expiration après sept jours.
- Intégration continue et publication GitHub Pages après fusion : réussies. La CI émet un avertissement de dépréciation Node 20 dans des actions GitHub utilisant des actions dont la cible est Node 20, forcées à Node 24 par le runner.

**Non testé** : paiement Stripe de bout en bout, webhook réellement reçu par Stripe, NOWPayments, envoi d’e-mails/webhooks externes, restauration d’une sauvegarde Supabase, fonctionnement avec stockage durable hébergeur, tests d’intrusion, tests navigateur/a11y automatisés ou revue juridique.

## 4. Modules du cahier des charges non livrés

Le travail livré ne constitue pas un SaaS complet. Restent notamment à développer/configurer :
- abonnements, facturation récurrente, gestion de quotas/crédits et portail de paiement SaaS;
- génération IA et coûts/limites par fournisseur;
- factures conformes et grand livre comptable, rapprochement bancaire, TVA et déclarations;
- vraie boutique e-commerce et réservations, catalogue et commandes dédiés pour les sites créés;
- éditeur graphique et export de créations;
- marketplace, partenaires vérifiés, affiliations et calcul des commissions;
- demandes de rendez-vous de consultation : formulaire authentifié client, échéance future limitée à 60 jours, suivi de réponse dans le portail et examen admin. Cela ne réserve aucun créneau dans un agenda externe; le rendez-vous n’est jamais confirmé automatiquement;
- pipeline commercial CRM avancé et automatisations; les relances restent manuelles;
- publication/hébergement effectifs des sites clients et gestion de domaines;
- workflow de suppression/anonymisation et rétention des données, récupération de mot de passe, export des fichiers;
- paramétrage de production des prestataires externes et preuve de tests en environnement de test/production.

Aucune intégration, commission, transaction, preuve sociale ou performance commerciale non constatée n’est revendiquée.

## 5. Prix et budget

Les valeurs initiales des prestations dans `shared/defaults.ts` sont des **prix catalogue de lancement modifiables**, non des ventes constatées : Essentiel **349 €**, Professionnel **690 €**, Premium **1 190 €**, Sur mesure **à partir de 1 490 € / sur devis**. La configuration par défaut les décrit comme prix HT; vérifier le catalogue et les obligations de l’éditeur avant toute publication commerciale. Une base déjà initialisée peut garder ses propres prix.

La page Tarifs affiche aussi des hypothèses d’abonnement : Gratuit 0 €, Starter 9,90 €/mois, Pro 19,90 €/mois, Business 39,90 €/mois; elles sont explicitement non commercialisées, sans gestion d’abonnement ni quotas. Son simulateur est une formule illustrative (nombre de sites × 690 € + abonnements × montant moyen), sans coûts, taxes, impayés ou conversion; le nombre de visiteurs n’influence pas le résultat.

Budget dépensé pour ces interventions : **0 €**. Aucun compte payant, clé ou service externe n’a été activé. La mise en production pourra exiger des coûts d’hébergement durable, stockage, domaines, frais de paiement, fournisseur IA ou e-mail; leur sélection et souscription nécessitent validation préalable.

## 6. Sécurité, données et exploitation

- Secrets doivent rester dans variables d’environnement privées; ne pas committer de clés, mots de passe, données bancaires ou secrets d’API.
- Une mise en production exige notamment un mot de passe administrateur long et unique (12 caractères minimum), configuration TLS/HTTPS, stockage durable, sauvegarde hors site et test de restauration.
- Les tests ne remplacent ni audit de sécurité indépendant ni validation de conformité RGPD/comptable par un professionnel.
- GitHub Pages sert une démonstration statique : pas d’API serveur ni de persistance distante pour les fonctionnalités CRM/financières/export.
- Aucun abonnement, paiement SaaS, fournisseur IA, e-mail transactionnel, marketplace ou notification externe n’est actif par défaut.

## 7. Déploiement et suites conseillées

La publication GitHub Pages a réussi après les changements. Le serveur Express est une cible séparée (Render déclaré); son stockage gratuit n’est pas durable selon la configuration actuellement suivie. Avant d’utiliser des données clients réelles : choisir/autoriser un hébergement avec stockage persistant, configurer des sauvegardes privées et vérifier une restauration, configurer les secrets et URLs publiques, tester Stripe en mode test, auditer l’accès aux fichiers, rédiger les documents juridiques et établir les règles de conservation/suppression.

Priorités proposées, sous réserve des comptes et décisions requis :
1. stockage persistant et restauration de sauvegarde vérifiée;
2. audit sécurité ciblé (sessions, uploads, CORS/CSRF, permissions, dépendances et journaux) et automatisation des tests d’API;
3. politique de confidentialité, mentions légales, durée de rétention et procédure de suppression/export complète;
4. tester le parcours demande → devis → acceptation → paiement → remboursement en environnement Stripe de test;
5. décider du périmètre de facturation/TVA et du CRM avant de développer les abonnements, l’IA, la boutique ou la marketplace.

## Références de livraison

Les PR intégrées durant cette continuation : #22 CRM, #23 vue financière, #24 export, #25 sécurité webhook Stripe, #26 tests CI, #27 révocation des sessions, #28 rapport d’audit, #29 correction remboursements, #30 protection des fichiers, #31 recherche CRM, #32 limites de requêtes, #33 expiration des liens fichiers, #34 rapport actualisé, #35 pagination sauvegardes, #36 tests financier/remboursements, #37 relances CRM, #38 export CSV financier, #39 précision export, #40 tâches projets, #41 partage de tâches client. Vérifier les workflows GitHub avant chaque nouvelle mise en production; l’URL du site statique connue est <https://asala77722.github.io/Cr-ateur-de-site/>.
