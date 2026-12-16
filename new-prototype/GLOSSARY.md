# GLOSSARY — Ubiquitous Language

The shared vocabulary of TuMePlay Guyane. This is a **glossary**, not a spec: it defines what words mean,
not how things are built. The words are French, as in the code (slugs, field names, enum values) and on
screen; the definitions are English.

## People and organisations

- **Jeune** — a young person aged 11 to 24 using the site jeunes. Has no account and no password; known
  only through an anonymous session and, while an order is active, a first name and a mobile number.
- **Tranche d'âge** — the age band a young person declares once per session: `11-14`, `15-17`, `18-24`,
  `25-plus`. It filters questions, contents and boxes. `25-plus` may play but cannot order ("Les box sont
  réservées aux 11 – 24 ans").
- **Référent** — the professional who hands boxes over and talks with the young person: school nurse,
  health centre, PMI, association. One référent = one pick-up point (`structure`) with an account on the
  espace référent. A school référent may be **réservé aux élèves** of its establishment.
- **Structure** — the public name of a référent's pick-up point, shown to young people.
- **Relais** — a peer educator group (`pair`) or a partner organisation (`partenaire`) that brings young
  people to the service. Each relais has a **code**; the link `/?via=CODE` records it as the **origine** of
  the session.
- **Pair éducateur** — a young person trained to talk about sexual health with other young people.
- **Équipe** — the staff using the back-office, with one of three roles: `admin` (everything), `contenu`
  (editorial collections), `pilotage` (read-only supervision and the steering view).
- **CeGIDD** — Centre gratuit d'information, de dépistage et de diagnostic (free testing centre for HIV,
  hepatitis and STIs); one of the orientations a référent can propose.
- **PMI** — Protection maternelle et infantile (maternal and child health centre).
- **ARS** — Agence régionale de santé, the regional health authority that steers the service.

## Content and quiz

- **Thème** — a topic of the site jeunes ("Découvre ton corps", "Explore ta sexualité", "Les premières
  fois", "SOS à qui t'adresser"), with its contents and, unless `quizActif` is off, its quiz.
- **Contenu** — a short card of a theme: title, text, optional picture, audio and external link ("En
  savoir plus"), optionally limited to some age bands.
- **Question** — a quiz question of a theme. Type `oui_non` (answers "Oui", "Non", "Je ne sais pas") or
  `choix` (2 to 4 custom answers, exactly one correct). It carries an **explication** and may link a
  **contenu lié** ("En lire plus").
- **Réponse neutre** — the "Je ne sais pas" answer (or a custom answer flagged `neutre`). Rewarded less
  than a right answer, more than a wrong one.
- **Quiz** — a run of N questions (setting, default 10) drawn at random among the active questions of a
  theme that match the age band. The run lives on the session while it lasts; answers are never stored
  per person.
- **Points** — the balance of the anonymous session, credited by the server for every answer: right 100,
  neutral 30, wrong 25 by default ("participation is always rewarded").
- **Seuil** — the points needed (and spent) to order a box (`seuilPointsCommande`, default 1,000).
- **Avis** — anonymous feedback on a question ("Je n'ai pas compris la question", "La réponse ne me semble
  pas correcte", "Il y a une faute", "Autre") with an optional comment.
- **Lieu utile** — a useful place listed on `/lieux-utiles` (testing, listening line, social help…),
  next to the active référents.
- **Page** — an editorial page: `mentions-legales`, `charte` (privacy), `contact`.
- **Onboarding** — the five slides of `/bienvenue`, shown at the first visit.
- **Snapshot legacy** — `packages/legacy-import/data/guyane.snapshot.json`, the versioned extract of the
  legacy Guyane content that the seed loads.

## Boxes and stock

- **Box** — the free kit a young person orders. A **box thématique** has a fixed content linked to a
  theme; the **box sur mesure** lets the young person pick exactly N products (`nbProduitsAuChoix`, default
  4), at most `maxParProduit` (default 2) of each.
- **Produit** — an item that goes into boxes (condoms, lubricant, self-test, booklet, card game…),
  with a category.
- **Livret** — the booklet of a box, in French or Nenge tongo (`languesLivret`). The legacy catalogue had
  one box per language; the rebuild has one box whose language-specific lines carry a `langue`.
- **Nenge tongo** — the Maroon creole language widely spoken along the Maroni river.
- **Stock** — the quantity of each product a référent holds, with a **seuil d'alerte**; at or below it the
  stock is **bas** (low) and raises an alert.

## Orders

- **Commande** — a young person's order: box (and booklet language or chosen products), référent,
  créneau, first name, mobile number, commune, quartier, age band, origin. **One active order per phone
  number.**
- **Code de retrait** — the order code `TMP-XXXX` the young person shows at pick-up (alphabet without
  0, O, 1, I, L).
- **Créneau** — a pick-up slot: a weekly recurring time range of a référent (day, start, end, places).
  An **occurrence** is a dated instance of it, offered from `delaiMinAvantCreneauHeures` ahead up to
  `horizonCreneauxJours`. A slot has a **capacité**; an order `a_confirmer` or `confirmee` holds a place.
- **Fermeture** — a closure period of a référent (inclusive local dates) during which no slot is offered.
- **Commune** / **Quartier** — where the young person lives (never an address); a quartier belongs to a
  commune, "Autre / je ne sais pas" is always offered.
- **Lien de confirmation** — the link `/c/<jeton>` sent by SMS. Opening it shows the order; the young
  person confirms with the button "Confirmer ma commande". Valid `validiteLienSmsMinutes` (default 30).
  Only the token's fingerprint is stored. The reminder SMS issues a new link, which replaces the earlier
  one.
- **Statuts de commande**:
  - `a_confirmer` — created, waiting for the SMS link; cancelled by the system when the link expires.
  - `confirmee` — confirmed through the link; points spent, référent alerted.
  - `remise` — the box was handed over (final).
  - `non_venu` — the slot passed without a hand-over; listed in **À rappeler**. Can be rescheduled
    (back to `confirmee`), handed over, cancelled or expire.
  - `expiree` — `non_venu` for `delaiExpirationJours` after the slot (final).
  - `annulee` — cancelled by the young person, the référent, the team or the system (final). **Annulée
    par** records who: `jeune`, `referent`, `equipe`, `systeme`.
- **Remboursement** — points given back when a confirmed (or no-show) order is cancelled by a person;
  never when the system cancels.
- **Délai entre deux box** — the minimum number of days between two boxes handed over to one number
  (`delaiEntreCommandesJours`, default 7).
- **Empreinte** — the keyed HMAC fingerprint of a phone number (or IP, session token, SMS token). It is
  what remains after erasure, for the delay rule and the count of boxes already handed over; it is itself
  erased after `dureeConservationEmpreinteJours`.
- **Effacement** — erasing first name, phone number, IP fingerprint and token of an order once it is
  final (`donneesEffaceesLe`).
- **Signalement** (order flag) — an unusual order: repeated IP (`ip_repetee`), insisting number
  (`numero_insistant`), repeated session (`session_repetee`).
- **Plafond SMS** — the service-wide daily budget of confirmation SMS (`plafondSmsParJour`, default 300);
  past it new orders and resends are refused until the next day.

## Hand-over (remise)

- **Remise** — both the act of handing the box over and the record of it, written without any name:
  - **type** — `box_commandee`, `autre_box`, `kit_partiel` (with the products given);
  - **origine de l'orientation** — how the young person came: `seul`, `pair`, `partenaire`,
    `etablissement`, `autre`;
  - **sujets abordés** — contraception, IST et dépistage, consentement, puberté et corps, grossesse,
    violences, vie affective, autre;
  - **orientation proposée** — aucune, CeGIDD / centre de santé sexuelle, PMI, médecin / sage-femme,
    psychologue / Maison des adolescents, assistante sociale, association, autre;
  - **durée de l'échange** — moins de 5 min, 5 à 15 min, plus de 15 min;
  - an optional **note** that must not identify the young person.
- **Rappel effectué** — a référent's record that they called a no-show back.
- **Reprogrammer** — moving a `non_venu` order to a new slot.

## Messages and jobs

- **Message** (outbox) — every SMS or e-mail sent, with its **gabarit** (`lien_confirmation`,
  `commande_confirmee`, `rappel_veille`, `alerte_referent`, `commande_annulee`, `commande_reprogrammee`),
  the masked recipient and its status (`envoye`, `echec`, `simule`).
- **Alerte référent** — the SMS and/or e-mail telling a référent about a new order (`canalAlerte`).
- **Rappel de la veille** — the SMS sent the day before a confirmed slot (`rappels-veille`).
- **Mode démonstration** (`DEMO_MODE`) — no real SMS is sent; the site shows the simulated link.
- **Tâche planifiée** — a job of Payload's queue: `rappels-veille`, `suivi-commandes`, `purge`, triggered
  through `/api/cron/<job>`.

## Steering

- **Pilotage** — the supervision of the service: the back-office's steering view `/admin/pilotage`,
  its alerts, and Metabase.
- **Événement** — an append-only anonymous analytics fact (session created, quiz finished, order
  confirmed…). A quiz answer event never carries a session.
- **Vues pilotage** — the SQL views of schema `pilotage` (`v_sessions`, `v_quiz`, `v_questions`,
  `v_commandes`, `v_remises`, `v_stocks`, `v_referents`, `v_alertes`), with no personal column.
- **Alertes** — commande sans réponse (still open N days after its slot), stock bas, référent inactif (no
  login for N days, or no slot), commande signalée.
- **Taux de venue** — orders handed over among those whose slot has passed (came versus no-show).
- **Paramètres** — the settings global of the back-office (points, thresholds, delays, SMS limits,
  retention, contact e-mail).
