import type { Seeder } from "./helpers";
import { type Block, richText } from "./lexical";

const A_VALIDER: Block = {
  kind: "p",
  text: "Texte provisoire, à valider par le porteur du service avant la mise en ligne.",
};

const PAGES: { slug: string; titre: string; blocs: Block[] }[] = [
  {
    slug: "mentions-legales",
    titre: "Mentions légales",
    blocs: [
      A_VALIDER,
      { kind: "h2", text: "Éditeur du site" },
      {
        kind: "p",
        text: "Le site TuMePlay Guyane est édité par : [nom et adresse du porteur à compléter].",
      },
      { kind: "h2", text: "Directeur ou directrice de la publication" },
      { kind: "p", text: "[Fonction à compléter]." },
      { kind: "h2", text: "Hébergement" },
      {
        kind: "p",
        text: "Le site et ses données sont hébergés en France par : [hébergeur et adresse à compléter].",
      },
      { kind: "h2", text: "Accessibilité" },
      {
        kind: "p",
        text: "Le site vise la conformité au référentiel général d'amélioration de l'accessibilité (RGAA). Une déclaration d'accessibilité sera publiée après audit.",
      },
      { kind: "h2", text: "Signaler un dysfonctionnement" },
      {
        kind: "p",
        text: "Si un défaut d'accessibilité t'empêche d'accéder à un contenu ou à une fonctionnalité, écris-nous à l'adresse indiquée sur la page « Nous contacter ». Sans réponse rapide de notre part, tu peux saisir le Défenseur des droits.",
      },
    ],
  },
  {
    slug: "charte",
    titre: "Charte de confidentialité",
    blocs: [
      A_VALIDER,
      { kind: "h2", text: "TuMePlay Guyane" },
      {
        kind: "p",
        text: "TuMePlay Guyane est un service de prévention en santé sexuelle pour les 11 – 24 ans de l'Ouest guyanais. Tu peux lire les contenus et répondre aux quiz sans créer de compte.",
      },
      { kind: "h2", text: "Responsable du traitement" },
      {
        kind: "p",
        text: "[Organisme responsable et coordonnées du délégué à la protection des données à compléter].",
      },
      { kind: "h2", text: "Ce que nous enregistrons" },
      {
        kind: "ul",
        items: [
          "Quiz : tes réponses ne sont jamais enregistrées avec ton identité. Nous ne gardons que des statistiques anonymes (nombre de bonnes réponses par question, par exemple).",
          "Points : ils sont rattachés à une session anonyme enregistrée dans un cookie de ton navigateur, avec ta tranche d'âge.",
          "Commande d'une box : ton prénom (un surnom suffit), ton numéro de téléphone portable, ta commune, ton quartier et ta tranche d'âge. Nous ne demandons ni e-mail, ni adresse postale.",
        ],
      },
      { kind: "h2", text: "Pourquoi ton numéro de téléphone" },
      {
        kind: "p",
        text: "Ton numéro remplace un compte : il sert à confirmer ta commande par SMS, à t'envoyer un rappel la veille du rendez-vous et à vérifier qu'il n'y a qu'une commande en cours par numéro et un délai minimum entre deux box.",
      },
      { kind: "h2", text: "Qui voit tes informations" },
      {
        kind: "p",
        text: "Seul le référent que tu as choisi voit ton prénom, ta tranche d'âge, ton quartier et ton numéro, tant que ta commande est en cours. Après l'échange, il note de façon anonyme les sujets abordés, sans aucune information permettant de t'identifier.",
      },
      { kind: "h2", text: "Combien de temps" },
      {
        kind: "ul",
        items: [
          "Ton prénom et ton numéro sont effacés dès que la box t'est remise, ou quand la commande est annulée ou expire.",
          "Nous gardons seulement une empreinte chiffrée et non réversible de ton numéro, pendant 12 mois au maximum, pour appliquer le délai entre deux box.",
          "Les statistiques anonymes sont conservées pour le pilotage du service.",
        ],
      },
      { kind: "h2", text: "Sous-traitants" },
      {
        kind: "p",
        text: "Hébergement : [à compléter]. Envoi des SMS : [prestataire à compléter]. Nous ne vendons ni ne cédons jamais tes informations.",
      },
      { kind: "h2", text: "Cookies" },
      {
        kind: "p",
        text: "Le site n'utilise que des cookies nécessaires à son fonctionnement : ta session anonyme (points), l'étape de ta commande en cours et le fait que tu as déjà vu l'écran de bienvenue. Aucun cookie publicitaire ni outil de mesure d'audience tiers.",
      },
      { kind: "h2", text: "Tes droits" },
      {
        kind: "p",
        text: "Tu peux demander l'accès à tes informations, leur correction ou leur effacement, ou t'opposer à leur utilisation, en écrivant à l'adresse de la page « Nous contacter ». Tu peux aussi adresser une réclamation à la CNIL (www.cnil.fr).",
      },
    ],
  },
  {
    slug: "contact",
    titre: "Nous contacter",
    blocs: [
      A_VALIDER,
      {
        kind: "p",
        text: "Tu as une question, une remarque, une suggestion (ou un message de soutien !) à nous envoyer ? Écris-nous à l'adresse ci-dessous.",
      },
      {
        kind: "p",
        text: "Pour une question sur ta commande, adresse-toi directement à ton référent : il est là pour t'écouter et répondre à tes questions.",
      },
    ],
  },
];

export async function seedPages(seeder: Seeder) {
  for (const page of PAGES) {
    await seeder.findOrCreate("pages", { slug: { equals: page.slug } }, () => ({
      slug: page.slug,
      titre: page.titre,
      contenu: richText(page.blocs),
    }));
  }
}
