# ATELIER VECTEUR — Plateforme Professionnelle de Création de Sites Internet Sur Mesure

Plateforme commerciale complète permettant aux particuliers, entrepreneurs et entreprises de concevoir visuellement leur futur site Internet en direct, d’estimer leur budget de manière transparente, de demander un devis, de suivre la réalisation de leur projet et de commander en ligne.

## Fonctionnalités principales

- **Page d’accueil haute couture** : identité visuelle sombre et contrastée, démonstrateur interactif, avantages stratégiques, services, réalisations pré-chargeables, étapes de commande, tarification dynamique et FAQ.
- **Configurateur interactif en 7 étapes** :
  1. **Type de site** (10 typologies métiers : vitrine, professionnel, entreprise, portfolio, immobilier, restaurant, réservation, boutique en ligne, événementiel, personnalisé).
  2. **Choix du design** (10 univers artistiques avec miniatures architecturales et harmonies dédiées).
  3. **Personnalisation graphique** (5 sélecteurs de couleurs HEX, 8 typographies locales embarquées, échelle de texte, forme des boutons, arrondi des angles, espacements, style de menu).
  4. **Structure du site** (activation des pages standards, création libre de pages personnalisées, suppression et réorganisation par glisser-déposer ou boutons tactiles).
  5. **Fonctionnalités** (19 modules activables individuellement avec descriptions et tarification paramétrable).
  6. **Identité de l’entreprise** (coordonnées, réseaux sociaux, téléversement réel du logo, de photos et de documents projet).
  7. **Récapitulatif, sauvegarde & demande de devis** (estimation détaillée temps réel et envoi référencé).
- **Prévisualisation en direct multi-supports** : mise à jour instantanée avec navigation réelle entre les pages configurées et bascule **Ordinateur / Tablette / Smartphone (iPhone)**.
- **Espace Client sécurisé (`/espace-client`)** : inscription, connexion, modification du profil, reprise et édition des configurations sauvegardées, validation des devis, suivi jalonné de réalisation, bibliothèque documentaire et historique.
- **Espace Administrateur privé (`/admin`)** : gestion des clients, chiffrage des devis, pilotage des commandes et de l’avancement projet, notes internes privées, édition des tarifs, des fonctionnalités, des modèles de design et des contenus du site (CMS).
- **Architecture Stripe prête pour la production** : connecteur `Stripe Checkout` + vérification cryptographique `Stripe-Signature` sur `/api/payments/webhook` (aucun paiement fictif n’est simulé tant que les clés API ne sont pas renseignées).

## Démarrage

```bash
npm install
npm run dev
```

Build et exécution en production :

```bash
npm run build
npm start
```

## Paramétrage Administrateur & Intégrations externes

1. **Initialisation du compte Administrateur** :
   - Au premier lancement, rendez-vous sur `/admin` pour créer votre compte administrateur principal via l’assistant sécurisé de première installation (qui se verrouille automatiquement dès la création), **ou** définissez `ADMIN_EMAIL` et `ADMIN_PASSWORD` dans votre environnement avant le démarrage.
2. **Activation des paiements en ligne Stripe** (optionnel) :
   - Copiez `.env.example` vers `.env` et renseignez :
     - `STRIPE_SECRET_KEY=sk_live_...` (ou `sk_test_...`)
     - `STRIPE_PUBLISHABLE_KEY=pk_live_...`
     - `STRIPE_WEBHOOK_SECRET=whsec_...` (pointant vers `https://votre-domaine.fr/api/payments/webhook` pour l’événement `checkout.session.completed`)
     - `PUBLIC_BASE_URL=https://votre-domaine.fr`
