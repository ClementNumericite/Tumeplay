import { Card, Chip, LinkButton, VisuallyHidden, typo } from "@repo/ui";
import type { ReactNode } from "react";
import type { LieuPublic, ReferentPublic } from "@/server/contenus";
import { IconClock, IconExternal, IconPhone, IconPin } from "./icons";

const TYPES_STRUCTURE: Record<NonNullable<ReferentPublic["typeStructure"]>, string> = {
  sante: "Santé",
  scolaire: "Établissement scolaire",
  association: "Association",
  institution: "Institution",
  autre: "Autre structure",
};

const CATEGORIES: Record<NonNullable<LieuPublic["categorie"]>, string> = {
  sante_sexuelle: "Santé sexuelle",
  depistage: "Dépistage",
  ecoute: "Écoute",
  urgence: "Urgence",
  social: "Social",
  autre: "Autre",
};

function Row({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="tmp-lieu__row">
      <dt>
        {icon}
        <VisuallyHidden>{label}</VisuallyHidden>
      </dt>
      <dd>{children}</dd>
    </div>
  );
}

function telHref(telephone: string): string | null {
  const digits = telephone.replace(/[^\d+]/g, "");
  return digits.length >= 3 ? `tel:${digits}` : null;
}

export function ReferentCard({ referent }: { referent: ReferentPublic }) {
  return (
    <Card as="li" headingLevel={3} title={typo(referent.structure)} data-testid="lieux-referent">
      <ul className="tmp-lieu__chips" aria-label="Caractéristiques">
        <li>
          <Chip tone="accent">Retrait des box</Chip>
        </li>
        {referent.typeStructure ? (
          <li>
            <Chip tone="info">{TYPES_STRUCTURE[referent.typeStructure]}</Chip>
          </li>
        ) : null}
        {referent.reserveAuxEleves ? (
          <li>
            <Chip tone="warning">Réservé aux élèves</Chip>
          </li>
        ) : null}
      </ul>
      {referent.nomContact ? (
        <p className="tmp-lieu__contact">{typo(referent.nomContact)}</p>
      ) : null}
      <dl className="tmp-lieu__rows">
        {referent.adresse ? (
          <Row icon={<IconPin />} label="Adresse">
            {typo(referent.adresse)}
          </Row>
        ) : null}
        {referent.horaires ? (
          <Row icon={<IconClock />} label="Horaires">
            {typo(referent.horaires)}
          </Row>
        ) : null}
      </dl>
    </Card>
  );
}

export function LieuCard({ lieu }: { lieu: LieuPublic }) {
  const tel = lieu.telephone ? telHref(lieu.telephone) : null;
  return (
    <Card
      as="li"
      headingLevel={3}
      title={typo(lieu.nom)}
      footer={
        lieu.url ? (
          <LinkButton
            href={lieu.url}
            target="_blank"
            rel="noopener noreferrer"
            variant="ghost"
            size="md"
            icon={<IconExternal />}
            data-testid="lieux-site-link"
          >
            Site internet
            <VisuallyHidden>{typo(` : ${lieu.nom} (nouvel onglet)`)}</VisuallyHidden>
          </LinkButton>
        ) : undefined
      }
      data-testid="lieux-lieu"
    >
      {lieu.categorie ? (
        <ul className="tmp-lieu__chips" aria-label="Catégorie">
          <li>
            <Chip tone="info">{CATEGORIES[lieu.categorie]}</Chip>
          </li>
        </ul>
      ) : null}
      {lieu.description ? <p className="tmp-lieu__description">{typo(lieu.description)}</p> : null}
      <dl className="tmp-lieu__rows">
        {lieu.adresse ? (
          <Row icon={<IconPin />} label="Adresse">
            {typo(lieu.adresse)}
          </Row>
        ) : null}
        {lieu.horaires ? (
          <Row icon={<IconClock />} label="Horaires">
            {typo(lieu.horaires)}
          </Row>
        ) : null}
        {lieu.telephone ? (
          <Row icon={<IconPhone />} label="Téléphone">
            {tel ? <a href={tel}>{lieu.telephone}</a> : lieu.telephone}
          </Row>
        ) : null}
      </dl>
    </Card>
  );
}
