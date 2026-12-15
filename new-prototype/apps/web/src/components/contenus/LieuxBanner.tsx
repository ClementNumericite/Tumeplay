import { IconArrowRight, typo } from "@repo/ui";
import Link from "next/link";

export function LieuxBanner() {
  return (
    <Link href="/lieux-utiles" className="tmp-banner" data-testid="home-lieux-banner">
      <span className="tmp-banner__text">{typo("Trouve les lieux utiles à tes besoins")}</span>
      <span className="tmp-banner__action">
        <IconArrowRight />
        <span className="tmp-banner__label">Voir</span>
      </span>
    </Link>
  );
}
