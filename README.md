# Automatismes · Première (EAM)

Application web d'entraînement aux automatismes de l'épreuve anticipée de mathématiques (3 niveaux × 6 thèmes × 200 questions).

- Chaque élève a son compte (identifiant + mot de passe) et sa progression est synchronisée sur tous ses appareils.
- Un compte administrateur (professeur) voit la progression de tous les élèves : réussite globale et par thème, erreurs avec la réponse correcte, dernière activité.

Technologies : React + Vite, Supabase (comptes + base de données), hébergement Vercel. Tout est gratuit pour un usage classe.

---

## A. Créer le service Supabase (10 minutes)

1. Va sur **supabase.com** et crée un compte gratuit (bouton *Start your project*).
2. Clique sur **New project** :
   - Name : par exemple `automatismes-premiere`
   - Database Password : choisis un mot de passe et garde-le (tu n'en auras plus besoin ensuite)
   - Region : **West EU (Paris)**
   - Clique sur **Create new project** et attends la fin de la création (2 à 3 minutes).
3. Crée les tables et la sécurité : dans le menu de gauche, ouvre **SQL Editor**, clique sur **New query**, colle tout le contenu du fichier `supabase/schema.sql` fourni avec ce projet, puis clique sur **Run**. Le message `Success. No rows returned` confirme que c'est bon.
4. Désactive la confirmation par e-mail (sinon les comptes élèves ne pourront pas se connecter) :
   - Menu **Authentication** -> **Providers** -> **Email**
   - Désactive l'interrupteur **Confirm email**
   - Clique sur **Save**.
5. Récupère tes deux clés : menu **Settings** (roue dentée) -> **API** :
   - **Project URL** : copie-la (exemple : `https://xxxx.supabase.co`)
   - **Project API keys** -> clé **anon public** : copie-la.
   Ce sont ces deux valeurs que tu donneras à Vercel à l'étape suivante.

## B. Publier l'application sur Vercel (10 minutes)

1. Va sur **vercel.com** et crée un compte gratuit.
2. Il faut d'abord mettre le code en ligne sur **GitHub** (c'est ce que Vercel lit) :
   - Crée un compte sur **github.com** si besoin.
   - Clique sur **+** en haut à droite -> **New repository**, nomme-le par exemple `automatismes-premiere`, laisse tout par défaut (public ou privé, comme tu veux), clique sur **Create repository**.
   - Sur la page qui suit, clique sur le lien **uploading an existing file**, puis glisse-dépose **tous les fichiers et dossiers de ce projet** (ou utilise l'ajout de fichiers). Attention : il faut que les fichiers `package.json`, `index.html`, le dossier `src/` et le dossier `supabase/` soient à la racine du dépôt, pas dans un sous-dossier.
   - Clique sur **Commit changes**.
3. Retourne sur Vercel : clique sur **Add New** -> **Project**, choisis ton dépôt `automatismes-premiere` dans la liste (autorise l'accès à GitHub la première fois) puis clique sur **Import**.
4. Avant de cliquer sur **Deploy**, ouvre la section **Environment Variables** et ajoute les deux variables :
   - `VITE_SUPABASE_URL` avec l'URL du projet (étape A.5)
   - `VITE_SUPABASE_ANON_KEY` avec la clé anon (étape A.5)
5. Clique sur **Deploy** et attends 1 à 2 minutes. Tu obtiens une adresse du type `https://automatismes-premiere.vercel.app` : c'est l'adresse de ton application, utilisable depuis n'importe quel téléphone ou ordinateur. Tu peux la partager aux élèves.

## C. Derniers réglages (5 minutes)

1. Ouvre l'adresse de l'application et crée **ton compte professeur** : onglet « Créer un compte », par exemple identifiant `lea` et un mot de passe (au moins 6 caractères).
2. Donne-toi le rôle administrateur : retourne dans Supabase -> **SQL Editor** -> **New query**, exécute (en remplaçant `lea` par ton identifiant) :
   ```sql
   update public.profiles set role = 'admin' where username = 'lea';
   ```
3. Recharge l'application : le bouton **Tableau de bord** apparaît en haut de l'écran.
4. Les élèves créent leur compte de la même façon depuis chez eux ; aucun réglage supplémentaire.

## Utilisation au quotidien

- **Élèves** : ils se connectent avec leur identifiant + mot de passe, choisissent leur niveau et s'entraînent. Leur progression suit le compte, pas l'appareil.
- **Professeur (tableau de bord)** : liste des élèves avec réussite globale, détail par niveau et par thème, erreurs en cours avec la réponse correcte, bouton « Réinitialiser la progression ».
- **Supprimer un compte élève** : uniquement depuis Supabase -> **Authentication** -> **Users** -> menu ⋯ -> **Delete user** (la progression est supprimée en même temps).

## Tester en local (facultatif, pour les curieux)

Prérequis : Node.js 18 ou plus (nodejs.org).

```bash
# 1. Copie .env.example en .env et remplis tes valeurs Supabase
# 2. Puis :
npm install
npm run dev
```

L'application tourne alors sur http://localhost:5173.

## Bonnes pratiques et vie privée (RGPD)

- Les données hébergées sont : identifiant (pseudonyme possible), nom affiché (peut être un prénom seul), mot de passe (chiffré par Supabase) et la progression (questions vues, erreurs, scores). Aucune adresse e-mail réelle n'est demandée aux élèves.
- Privilégie des prénoms ou des pseudonymes plutôt que des noms complets.
- En tant qu'enseignant, tu es responsable de ces données : préviens les élèves (et les parents si mineurs) que la progression est enregistrée en ligne dans le cadre du cours, et supprime les comptes en fin d'année (Supabase -> Authentication -> Users).
- Supabase (Europe, si région Paris choisie) et Vercel sont des hébergeurs tiers : n'y mets jamais d'informations sensibles.
