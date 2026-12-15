import { Card, typo } from "@repo/ui";
import Link from "next/link";
import type { ThemeCarte } from "@/server/contenus";
import { CmsImage } from "./CmsImage";
import { SoundButton } from "./SoundButton";

export interface ThemeCardProps {
  theme: ThemeCarte;
  index: number;
}

export function ThemeCard({ theme, index }: ThemeCardProps) {
  return (
    <Card
      as="li"
      className="tmp-theme-card"
      headingLevel={2}
      title={
        <Link
          href={`/themes/${theme.slug}`}
          className="tmp-theme-card__link"
          data-testid="home-theme-link"
        >
          {typo(theme.titre)}
        </Link>
      }
      media={
        <CmsImage
          image={theme.image}
          alt=""
          sizes="(min-width: 768px) 540px, 100vw"
          priority={index < 2}
          fallback={{ variant: index }}
        />
      }
      data-testid="home-theme-card"
    >
      {theme.audio ? (
        <SoundButton src={theme.audio.url} label={theme.titre} className="tmp-theme-card__sound" />
      ) : null}
    </Card>
  );
}
