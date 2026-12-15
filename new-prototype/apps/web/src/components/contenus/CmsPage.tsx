import "./contenus.css";
import { typo } from "@repo/ui";
import type { ReactNode } from "react";
import { ContentColumn } from "@/components/shell/ContentColumn";
import { PageTitle } from "@/components/shell/PageTitle";
import type { PagePublique } from "@/server/contenus";
import { RichTextContent } from "./rich-text";

export interface CmsPageProps {
  page: PagePublique;
  children?: ReactNode;
  "data-testid"?: string;
}

/** An editorial page of the `pages` collection (mentions légales, charte, contact). */
export function CmsPage({ page, children, "data-testid": testId }: CmsPageProps) {
  return (
    <ContentColumn data-testid={testId}>
      <PageTitle back={{ href: "/", label: "Retour à l'accueil" }} title={typo(page.titre)} />
      <RichTextContent data={page.contenu} className="tmp-prose" />
      {children}
    </ContentColumn>
  );
}
