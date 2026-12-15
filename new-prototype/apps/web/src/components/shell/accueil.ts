import config from "@payload-config";
import { unstable_cache } from "next/cache";
import { getPayload } from "payload";
import { ACCUEIL_TAG } from "@/globals/Accueil";

export const getMentionInstitutionnelle = unstable_cache(
  async (): Promise<string | null> => {
    const payload = await getPayload({ config });
    const accueil = await payload.findGlobal({ slug: "accueil", depth: 0 });
    return accueil.mentionInstitutionnelle?.trim() || null;
  },
  ["shell-mention-institutionnelle"],
  { tags: [ACCUEIL_TAG], revalidate: 3600 },
);
