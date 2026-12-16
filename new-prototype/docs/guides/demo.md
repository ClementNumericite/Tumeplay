# Démonstration en 5 minutes

Pour le product owner. Base locale préparée (`README.md`, « Getting started » : `pnpm db:migrate`,
`pnpm db:seed`, `pnpm db:seed:demo`, `pnpm dev`), adresse <http://localhost:3000>.

Mot de passe de tous les comptes : `tumeplay-demo-2026`.

| Outil | Adresse | Compte |
| --- | --- | --- |
| Site jeunes | <http://localhost:3000/?via=PAIRSLM> | aucun |
| Espace référent | <http://localhost:3000/referent> | `centre.sante@referents.tumeplay.test` |
| Back-office | <http://localhost:3000/admin> | `admin@tumeplay.example.org` |
| Pilotage seul | <http://localhost:3000/admin/pilotage> | `pilotage@tumeplay.example.org` |

## Avant de commencer (1 fois)

Back-office → **Paramètres** → onglet **Commandes** → « Points nécessaires pour commander » : `250`
→ **Sauvegarder**. Avec 1 000 points (valeur par défaut), il faut un quiz sans faute.

Prévoir deux fenêtres : une en navigation privée, format téléphone (le jeune), une normale (référent,
back-office).

## 1. Le jeune (2 min)

1. Ouvrir `/?via=PAIRSLM` : le lien d'un pair éducateur. Arrivée sur les 5 écrans d'accueil →
   **Commencer**.
2. Choisir **Découvre ton corps** : contenus (texte replié, « En lire plus »), puis **Répondre au quiz**.
3. Tranche d'âge **15 – 17 ans**, puis répondre aux 10 questions. Montrer : chaque réponse rapporte des
   points (bonne 100, « Je ne sais pas » 30, mauvaise 25), la bonne réponse et l'explication n'arrivent
   qu'après la réponse, le compteur de points en haut à droite.
4. Résultat **Bravo !** → **Commander**.
5. Choisir une box (**Plus d'infos** montre son contenu, et le livret en français ou en nenge tongo) →
   **Commander** → **Chez un référent** → **Centre de santé de Saint-Laurent (démonstration)** → un créneau
   → **Suivant**.
6. Prénom (un surnom suffit), numéro fictif `06 39 98 xx xx`, commune, quartier → récapitulatif → cocher
   l'accord SMS → **Valider**.
7. **Vérifie tes SMS !** : en mode démonstration aucun SMS ne part ; l'encadré « Mode démonstration »
   donne le lien du SMS simulé → **Ouvrir le lien du SMS**.
8. Le lien n'a rien confirmé tout seul (un aperçu de lien ne doit pas commander) : **Confirmer ma
   commande**. Écran final : le code de retrait (ex. `TMP-HR4S`), où, quand, le contenu de la box. Noter
   le code.

À dire : pas de compte, pas d'adresse ; une seule commande active par numéro ; 7 jours minimum entre deux
box ; le numéro et le prénom sont effacés à la remise.

## 2. Le référent (1 min 30)

1. `/referent` → se connecter avec `centre.sante@referents.tumeplay.test`.
2. Tableau de bord : Aujourd'hui, À venir, **À rappeler** (jeunes non venus), Remises récentes, alerte de
   stock bas.
3. Rechercher le code noté → fiche commande : prénom, âge, quartier, téléphone (appel en un geste), quiz
   réalisés, **box déjà remises à ce numéro**, articles à préparer, historique.
4. **Remettre la box** : ce qui a été remis, origine (ex. pair éducateur), sujets abordés, orientation
   proposée, durée de l'échange → **Enregistrer la remise**. Message : le prénom et le numéro sont effacés.
5. Si le temps le permet : **Créneaux** (horaires de la semaine, fermetures) et **Stock**.

## 3. Le pilotage (1 min 30)

1. `/admin` (compte admin) → **Tableau de pilotage** (lien dans le menu) : alertes (commande sans réponse,
   stock bas, référent inactif, commande signalée), jeunes connectés et part venue par un pair, quiz
   terminés, taux de venue, commandes par commune et tranche d'âge, échanges et orientations, stock et
   activité par référent ; période 7 / 30 / 90 jours. Les chiffres viennent de l'activité de
   démonstration (`db:seed:demo`) plus la commande qui vient d'être remise.
2. **Suivi → Messages envoyés** : chaque SMS et e-mail de la démonstration, statut « Simulé »,
   destinataire masqué (`06 39 •• •• 07`). C'est ce qui partirait chez l'opérateur SMS.
3. **Paramètres** : seuil de points, délai entre deux box, places par créneau, durée du lien SMS, plafond
   quotidien de SMS, durées de conservation. Remettre le seuil à `1000` après la démonstration.

À dire : le compte `pilotage` voit tout cela sans aucune donnée personnelle ; Metabase lit les mêmes vues
anonymes.

## Comment fonctionne le SMS simulé

`SMS_DRIVER=console` : chaque SMS est écrit dans **Messages envoyés** (statut « Simulé ») au lieu d'être
envoyé. `DEMO_MODE=true` affiche en plus le lien de confirmation à l'écran. En production : un vrai
opérateur (`SMS_DRIVER=http`) et `DEMO_MODE=false`, refusé sinon par l'application.
