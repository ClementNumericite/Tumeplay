import type { ReactNode } from "react";
import {
  Alert,
  BackLink,
  Button,
  Card,
  Checkbox,
  Chip,
  EmptyState,
  IconAlert,
  IconArrowRight,
  IconBack,
  IconCheck,
  IconChevronDown,
  IconClose,
  IconInfo,
  IconPoints,
  IconSound,
  LinkButton,
  Modal,
  PointsPill,
  RadioCards,
  SelectField,
  Spinner,
  Stepper,
  TextareaField,
  TextField,
  ToggleChip,
  typo,
  Underline,
} from "../src";

type Theme = "dark" | "pro";

const noop = () => {};

const communes = [
  { value: "saint-laurent", label: "Saint-Laurent-du-Maroni" },
  { value: "mana", label: "Mana" },
  { value: "apatou", label: "Apatou" },
  { value: "maripasoula", label: "Maripasoula" },
];

const tunnelSteps = [
  "Choix de la box",
  "Mode de retrait",
  "Référent et créneau",
  "Tes informations",
  "Récapitulatif",
];

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="gallery-panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Header({ logo }: { logo: string }) {
  return (
    <div className="gallery-header">
      <img src={logo} alt="Tumeplay" width={140} height={27} />
      <PointsPill points={1580} href="#commande" hint="commander ta box" />
    </div>
  );
}

function InformationsScreen({ logo, theme }: { logo: string; theme: Theme }) {
  return (
    <div className="gallery-screen">
      <Header logo={logo} />
      <div className="gallery-page">
        <BackLink href="#retrait" />
        <Stepper steps={tunnelSteps} current={4} />
        <h1 className="tmp-title-l">Complète tes informations</h1>
        <form className="gallery-form" noValidate>
          <TextField
            id={`${theme}-prenom`}
            label="Prénom"
            required
            placeholder="Ton prénom"
            description="Un surnom suffit."
          />
          <TextField
            id={`${theme}-telephone`}
            label="Numéro de téléphone"
            type="tel"
            required
            placeholder="0694 00 00 00"
            defaultValue="06 12"
            error="Ce numéro n'est pas valide. Exemple : 0694 12 34 56."
          />
          <SelectField
            id={`${theme}-commune`}
            label="Ta commune"
            required
            placeholder="Choisis ta commune"
            options={communes}
          />
          <p className="tmp-mention">
            * Champs obligatoires pour le suivi et la réception de ta commande
          </p>
          <Button type="submit" block>
            Suivant
          </Button>
        </form>
      </div>
    </div>
  );
}

function RetraitScreen({ logo }: { logo: string }) {
  return (
    <div className="gallery-screen">
      <Header logo={logo} />
      <div className="gallery-page">
        <BackLink href="#commande" />
        <h1 className="tmp-title-l">
          Choisis le mode de retrait
          <IconSound className="gallery-inline-icon" title="Écouter le texte" />
        </h1>
        <p style={{ margin: 0 }}>
          Choisis le référent chez qui tu souhaites retirer ta box. Le référent est là pour
          t&apos;écouter et répondre à tes questions. Il te proposera un petit entretien la première
          fois que tu iras le voir. Pas de panique, 100% confidentialité, 0% stress !
        </p>
        <p style={{ margin: 0 }}>
          Les référents en milieu scolaire sont uniquement accessibles aux élèves de ces
          établissements.
        </p>
        <LinkButton href="#referent">Chez un référent</LinkButton>
        <Underline />
      </div>
    </div>
  );
}

function ThemeSection({ theme, logo }: { theme: Theme; logo: string }) {
  return (
    <section className="gallery-theme" data-theme={theme === "pro" ? "pro" : undefined}>
      <h1>{theme === "pro" ? "Thème pro (espace référent)" : "Thème sombre (site jeunes)"}</h1>
      <div className="gallery-shells" data-testid={`gallery-${theme}-screens`}>
        <InformationsScreen logo={logo} theme={theme} />
        <RetraitScreen logo={logo} />
      </div>
      <div className="gallery-grid" data-testid={`gallery-${theme}-components`}>
        <Panel title="Button">
          <div className="gallery-row">
            <Button>Primaire</Button>
            <Button variant="secondary">Secondaire</Button>
            <Button variant="ghost">Discret</Button>
          </div>
          <div className="gallery-row">
            <Button size="md">Taille md</Button>
            <Button size="md" variant="secondary">
              Secondaire md
            </Button>
            <Button size="md" variant="ghost">
              Discret md
            </Button>
          </div>
          <div className="gallery-row">
            <Button loading>Valider</Button>
            <Button disabled>Désactivé</Button>
            <Button variant="secondary" disabled>
              Désactivé
            </Button>
          </div>
          <Button block icon={<IconArrowRight />}>
            Répondre au quiz
          </Button>
          <LinkButton href="#suivi" variant="secondary" block>
            Lien bouton
          </LinkButton>
          <LinkButton variant="secondary">Lien désactivé</LinkButton>
        </Panel>

        <Panel title="TextField, TextareaField, SelectField">
          <TextField id={`${theme}-code`} label="Code postal" inputMode="numeric" />
          <TextField
            id={`${theme}-disabled`}
            label="Champ désactivé"
            disabled
            defaultValue="97320"
          />
          <SelectField
            id={`${theme}-quartier`}
            label="Ton quartier"
            required
            placeholder="Choisis ton quartier"
            options={[{ value: "autre", label: "Autre / je ne sais pas" }]}
            error="Choisis ton quartier."
          />
          <TextareaField
            id={`${theme}-remarque`}
            label="Remarque"
            required
            placeholder="Écris ici ta remarque"
            rows={3}
          />
        </Panel>

        <Panel title="Checkbox">
          <Checkbox
            id={`${theme}-sms`}
            label="J'accepte de recevoir des SMS de TuMePlay au sujet de ma commande (confirmation, rappel)."
            required
          />
          <Checkbox id={`${theme}-checked`} label="Case cochée" defaultChecked />
          <Checkbox
            id={`${theme}-error`}
            label="Case obligatoire non cochée"
            required
            error="Tu dois accepter pour valider ta commande."
          />
          <Checkbox id={`${theme}-disabled-check`} label="Case désactivée" disabled />
        </Panel>

        <Panel title="RadioCards — pill (quiz)">
          <RadioCards
            id={`${theme}-quiz`}
            name={`${theme}-quiz`}
            legend="Tous les pénis se ressemblent ?"
            variant="pill"
            defaultValue="non"
            options={[
              { value: "oui", label: "Oui" },
              { value: "non", label: "Non" },
              { value: "nsp", label: "Je ne sais pas" },
            ]}
          />
        </Panel>

        <Panel title="RadioCards — card (créneaux)">
          <RadioCards
            id={`${theme}-slot`}
            name={`${theme}-slot`}
            legend="Choisis ton créneau"
            description="Créneaux des 14 prochains jours."
            defaultValue="b"
            options={[
              {
                value: "a",
                label: "Mardi 22 décembre",
                description: "14 h 00 – 14 h 30",
                meta: "3 places",
              },
              {
                value: "b",
                label: "Mercredi 23 décembre",
                description: "9 h 00 – 9 h 30",
                meta: "1 place",
              },
              {
                value: "c",
                label: "Jeudi 24 décembre",
                description: "10 h 00 – 10 h 30",
                meta: "Complet",
                disabled: true,
              },
            ]}
            error={theme === "pro" ? "Choisissez un créneau." : undefined}
          />
        </Panel>

        <Panel title="Card">
          <Card
            as="article"
            tone="accent"
            media={<div className="gallery-media" />}
            title="La box : Découvre ton corps"
            footer={
              <LinkButton href="#box" variant="ghost" size="md">
                Plus d&apos;infos
              </LinkButton>
            }
          >
            <p>
              Une box pour mieux connaître ton corps : préservatifs, lubrifiant et un livret en
              français ou en nenge tongo.
            </p>
          </Card>
          <Card title="Médiatrice CDPS Javouhey" headingLevel={3}>
            <p>Bourg de Javouhey, 97360 Mana</p>
          </Card>
        </Panel>

        <Panel title="Modal (light)">
          <div className="gallery-modal-frame">
            <Modal
              open
              onClose={noop}
              title="Presque !"
              description="Il te faut 1 000 points pour commander une box."
              footer={<Button>Répondre au quiz</Button>}
            >
              <p style={{ margin: 0 }}>Réponds à quelques questions pour gagner des points.</p>
            </Modal>
          </div>
        </Panel>

        <Panel title="Modal (dark)">
          <div className="gallery-modal-frame">
            <Modal open onClose={noop} tone="dark" title="Quel âge as-tu ?">
              <RadioCards
                name={`${theme}-age`}
                legend="Ta tranche d'âge"
                hideLegend
                variant="pill"
                options={[
                  { value: "moins-15", label: "Moins de 15 ans" },
                  { value: "15-17", label: "15 – 17 ans" },
                  { value: "18-24", label: "18 – 24 ans" },
                  { value: "25-plus", label: "25 ans et plus" },
                ]}
              />
            </Modal>
          </div>
        </Panel>

        <Panel title="Chip, ToggleChip">
          <div className="gallery-row">
            <Chip>Neutre</Chip>
            <Chip tone="accent">Réservé aux élèves</Chip>
            <Chip tone="warning">À confirmer</Chip>
            <Chip tone="success">Confirmée</Chip>
            <Chip tone="danger">À rappeler</Chip>
            <Chip tone="info">Remise</Chip>
          </div>
          <div className="gallery-row">
            <ToggleChip pressed>Saint-Laurent-du-Maroni</ToggleChip>
            <ToggleChip pressed={false}>Mana</ToggleChip>
            <ToggleChip pressed={false}>Apatou</ToggleChip>
          </div>
        </Panel>

        <Panel title="PointsPill, Underline, BackLink">
          <div className="gallery-row">
            <PointsPill points={880} />
            <PointsPill points={12450} />
            <PointsPill points={880} size="lg" />
          </div>
          <Underline />
          <Underline align="center" />
          <BackLink href="#accueil" label="Reste en contact" showLabel />
        </Panel>

        <Panel title="Alert">
          <Alert title="Bon à savoir">Ton code de retrait est valable jusqu&apos;au créneau.</Alert>
          <Alert tone="success" title="Ta commande a bien été prise en compte !" />
          <Alert tone="warning">Ce créneau vient d&apos;être complet, choisis-en un autre.</Alert>
          <Alert tone="danger" title="Trop de tentatives." announce>
            Réessaie plus tard.
          </Alert>
        </Panel>

        <Panel title="Spinner, Stepper">
          <div className="gallery-row">
            <Spinner />
            <Spinner size="sm" />
          </div>
          <Stepper steps={tunnelSteps} current={1} />
          <Stepper steps={tunnelSteps} current={5} />
        </Panel>

        <Panel title="EmptyState">
          <EmptyState
            icon={<IconInfo />}
            title="Aucun créneau disponible"
            action={
              <LinkButton href="#referents" variant="secondary" size="md">
                Choisir un autre référent
              </LinkButton>
            }
          >
            <p>Ce référent n&apos;a pas de créneau libre dans les 14 prochains jours.</p>
          </EmptyState>
        </Panel>

        <Panel title="EmptyState compact">
          <EmptyState variant="compact" title="Personne à rappeler." />
          <EmptyState
            variant="compact"
            icon={<IconInfo />}
            title={typo("Aucun retrait prévu aujourd'hui.")}
            action={
              <LinkButton href="#creneaux" variant="secondary" size="md">
                Gérer mes créneaux
              </LinkButton>
            }
          />
        </Panel>

        <Panel title="Icônes">
          <div className="gallery-icons">
            <IconBack />
            <IconArrowRight />
            <IconClose />
            <IconSound />
            <IconPoints />
            <IconCheck />
            <IconChevronDown />
            <IconAlert />
            <IconInfo />
          </div>
        </Panel>
      </div>
    </section>
  );
}

export function Gallery({ logo, logoPro }: { logo: string; logoPro: string }) {
  return (
    <>
      <ThemeSection theme="dark" logo={logo} />
      <ThemeSection theme="pro" logo={logoPro} />
    </>
  );
}
