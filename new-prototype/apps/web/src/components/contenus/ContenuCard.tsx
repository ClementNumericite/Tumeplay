import { Card, LinkButton, VisuallyHidden, cx, typo } from "@repo/ui";
import type { ContenuCarte } from "@/server/contenus";
import { CmsImage } from "./CmsImage";
import { ExpandableText } from "./ExpandableText";
import { IconExternal } from "./icons";
import { blockCount, plainTextLength, RichTextContent } from "./rich-text";
import { SoundButton } from "./SoundButton";

const CLAMP_MIN_CHARACTERS = 220;

export interface ContenuCardProps {
  contenu: ContenuCarte;
  /** Position in the list, to vary the picture fallback. */
  index: number;
}

export function ContenuCard({ contenu, index }: ContenuCardProps) {
  const titre = typo(contenu.titre);
  const textId = `contenu-${contenu.id}-texte`;
  const clampable =
    plainTextLength(contenu.texte) > CLAMP_MIN_CHARACTERS || blockCount(contenu.texte) > 2;
  return (
    <Card
      as="article"
      id={`contenu-${contenu.id}`}
      tabIndex={-1}
      className={cx("tmp-contenu-card", !contenu.image && "tmp-contenu-card--sans-image")}
      headingLevel={2}
      tone="accent"
      title={titre}
      media={
        <CmsImage
          image={contenu.image}
          alt=""
          sizes="(min-width: 752px) 720px, 100vw"
          fallback={{ variant: index, size: "band" }}
        />
      }
      footer={
        contenu.lienExterne ? (
          <LinkButton
            href={contenu.lienExterne}
            target="_blank"
            rel="noopener noreferrer"
            variant="ghost"
            size="md"
            className="tmp-contenu-card__external"
            icon={<IconExternal />}
            data-testid="contenu-external-link"
          >
            En savoir plus
            <VisuallyHidden>{typo(` : ${contenu.titre} (nouvel onglet)`)}</VisuallyHidden>
          </LinkButton>
        ) : undefined
      }
      data-testid="contenu-card"
    >
      {contenu.audio ? (
        <SoundButton
          src={contenu.audio.url}
          label={contenu.titre}
          className="tmp-contenu-card__sound"
        />
      ) : null}
      <ExpandableText id={textId} label={contenu.titre} clampable={clampable}>
        <RichTextContent data={contenu.texte} headingOffset={1} />
      </ExpandableText>
    </Card>
  );
}
