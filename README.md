# ATELIER VECTEUR

Application web existante de création de sites sur mesure, complétée par un parcours de demande de devis et de suivi de projets. Les pages publiques distinguent les fonctions effectivement présentes des modules envisagés. Le produit n'est pas encore un SaaS tout-en-un commercialisé.

## État fonctionnel

Rapport détaillé d’audit, d’avancement, de tests, de sécurité, de déploiement et de limites : [RAPPORT_ETAT_SAAS.md](./RAPPORT_ETAT_SAAS.md).

**Déjà implémenté dans ce dépôt**
- React 19 + TypeScript + Vite côté navigateur; Express 4 et SQLite (`node:sqlite`) côté serveur (Node.js >= 22.5 requis).
- Site vitrine, démonstrations de modèles et configurateur multi-étapes avec aperçu responsive, champs de brief, prix estimé et envoi de demande.
- Comptes client et espace de suivi pour configurations, devis, commandes et activités; console d’administration protégée par rôle pour le catalogue et les projets.
- Carnet CRM réservé aux comptes authentifiés : gestion et filtrage des contacts, origine du lead, notes et date de relance avec signalement des retards, avec isolation des données par utilisateur.
- Export JSON des données applicatives du compte (profil, configurations, devis, commandes, CRM, historique) depuis l’espace client; les binaires téléversés sont exclus, mais leurs références peuvent apparaître dans les configurations exportées.
- Vue financière administrateur calculée depuis les commandes payées/en attente/remboursées, avec saisie manuelle des dépenses et export CSV des mouvements enregistrés; le solde affiché n’est pas un bénéfice net et les revenus SaaS non intégrés sont signalés comme non mesurés.
- Tableau de tâches de projet réservé à l’administration, lié aux commandes avec statut et échéance; les tâches ne sont pas visibles aux clients, qui conservent le suivi global du projet.
- Téléversement de documents avec limites de taille/extensions et de fréquence; nouveaux fichiers servis par URL porteuse à jeton, plutôt qu’en exposition statique du dossier; journalisation métier dans SQLite. Les liens bearer expirent après 7 jours, mais restent partageables pendant cette période; la révocation immédiate/suppression depuis l’interface n’est pas disponible.
- Limitation en mémoire des tentatives d’authentification et d’inscription par IP; ces compteurs sont locaux au processus et ne remplacent pas un WAF.
- Connecteur Stripe Checkout et endpoint de webhook signé préparés. Ils ne sont utilisables qu’après configuration et test avec les clés correspondantes.
- Nouvelles pages `/fonctionnalites`, `/tarifs` et `/solutions/:sector`, avec état explicite des modules absents et simulateur d’hypothèses côté navigateur.

**Pas fourni/activé par défaut**
Les abonnements SaaS, la comptabilité/facturation conforme, les outils IA, la boutique, la réservation, l’éditeur graphique/export, la marketplace, les affiliations, commissions, notifications email et l’hébergement/publication des sites clients ne sont pas disponibles. Le CRM livré est limité à un carnet de contacts (pas de pipeline commercial automatisé). Ces outils serveur sont absents de la version GitHub Pages statique. Les tarifs SaaS sont des hypothèses non achetables. Le simulateur public n’est pas une prévision. La vue financière admin s’appuie sur les commandes et dépenses saisies, pas sur un grand livre comptable ni sur les abonnements.

## Installation et développement

```bash
npm ci
npm run dev
```

L’application serveur et Vite servent ensemble sur le port 3000 par défaut. Vérifications :

```bash
npm test
npm run typecheck
npm run build
npm start
```

La suite automatisée inclut actuellement des tests unitaires de signature Stripe (rotation des signatures, horodatage anti-rejeu et rejets). Elle ne remplace pas les tests d’intégration avec un compte Stripe configuré.

Le build de production doit être généré avant `npm start`. La base et les téléversements sont écrits par défaut dans `data/` et `uploads/` (ignorés par Git). Les chemins peuvent être définis avec `DATA_DIR` et `UPLOADS_DIR`. En production, ces variables ne rendent pas le stockage durable à elles seules : elles doivent pointer vers un volume persistant réellement fourni et monté par l’hébergeur. Le service Render de ce dépôt est sur l’offre gratuite sans volume durable configuré; les fichiers et la base risquent donc d’être perdus lors d’un redéploiement ou redémarrage.

Une sauvegarde optionnelle vers un bucket **privé** Supabase Storage est préparée : définir `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` dans les secrets serveur (jamais dans Git ou le navigateur). Le serveur vérifie/crée un bucket privé, restaure le dernier snapshot SQLite et les fichiers au démarrage, puis sauvegarde la base périodiquement (intervalle d’une minute) et les fichiers modifiés. Sans ces variables, aucune sauvegarde distante n’est faite. Ce mécanisme est une sauvegarde avec une fenêtre de perte pouvant aller jusqu’à environ une minute et dépend des quotas, de la disponibilité et des politiques de rétention du fournisseur; ce n’est pas une base de données distante active ni une garantie sans perte. Tester la restauration et conserver une copie indépendante avant d’y mettre des données de production.

## Configuration opérationnelle

Copier `.env.example` dans un fichier local `.env` (non versionné) ou utiliser les variables secrètes de l’hébergeur. Définir une adresse administrateur et un mot de passe unique d’au moins 12 caractères via `ADMIN_EMAIL` et `ADMIN_PASSWORD`. Ne pas mettre de secret dans le navigateur ni dans le dépôt.

Stripe est optionnel. Configurer `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` et `PUBLIC_BASE_URL`, puis valider les parcours en mode test, les événements de webhook et les remboursements avant une mise en production. Le webhook vérifie la signature avec fenêtre anti-rejeu de cinq minutes, l’état payé, devise, montant et identifiant de session rattaché à la commande; ceci ne remplace pas un test de bout en bout en environnement Stripe. Sans secrets, aucun encaissement n’est supposé disponible. Aucun service payant n’est requis pour le développement local.

Les prix des prestations sont centralisés dans `shared/defaults.ts` pour les valeurs initiales et modifiables via l’administration. Une base déjà initialisée conserve son catalogue en base; les valeurs par défaut modifiées ne remplacent pas automatiquement ses prix existants. Dans ce cas, modifier les prix depuis la console administrateur.

## Limites avant commercialisation

L’application nécessite encore un audit de sécurité et juridique avant d’y traiter des données clients en production. En particulier: stockage de fichiers local, politique de rétention/suppression et export RGPD à finaliser (export disponible, fichiers exclus), récupération de mot de passe absente, notifications externes conditionnelles, politique/mentions légales à compléter avec les véritables informations de l’éditeur. Un changement de mot de passe révoque les autres sessions de l’utilisateur. Les prestations, délais, domaine, hébergement et obligations comptables doivent être confirmés par contrat. Ne pas présenter les estimations du configurateur comme des devis fermes.
