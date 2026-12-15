import { typo } from "@repo/ui";
import type { Metadata } from "next";
import { CmsPage } from "@/components/contenus/CmsPage";
import { getPage, type PagePublique } from "@/server/contenus";
import { getParametres } from "@/server/parametres";

export const metadata: Metadata = { title: "Nous contacter" };

const PAGE_PAR_DEFAUT: PagePublique = {
  slug: "contact",
  titre: "Nous contacter",
  contenu: {
    root: { type: "root", children: [], direction: null, format: "", indent: 0, version: 1 },
  },
};

export default async function ContactPage() {
  const [page, parametres] = await Promise.all([getPage("contact"), getParametres()]);
  const email = parametres.emailContact;
  return (
    <CmsPage page={page ?? PAGE_PAR_DEFAUT} data-testid="contact">
      <div className="tmp-contact__email">
        {email ? (
          <>
            <p>{typo("Écris-nous à l'adresse :")}</p>
            <a
              href={`mailto:${email}?subject=${encodeURIComponent("TuMePlay Guyane")}`}
              className="tmp-contact__address"
              data-testid="contact-email"
            >
              {email}
            </a>
          </>
        ) : (
          <p data-testid="contact-email-missing">
            {typo(
              "L'adresse de contact sera bientôt disponible. En attendant, tu peux t'adresser à un des lieux utiles.",
            )}
          </p>
        )}
      </div>
    </CmsPage>
  );
}
