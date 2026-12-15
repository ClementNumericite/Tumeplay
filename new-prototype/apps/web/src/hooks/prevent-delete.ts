import { APIError, type CollectionBeforeDeleteHook, type CollectionSlug } from "payload";

type Reference = { collection: CollectionSlug; field: string; label: string };

export function preventDeleteWhenReferenced(references: Reference[]): CollectionBeforeDeleteHook {
  return async ({ id, req }) => {
    for (const { collection, field, label } of references) {
      const { totalDocs } = await req.payload.count({
        collection,
        where: { [field]: { equals: id } },
        req,
      });
      if (totalDocs > 0) {
        throw new APIError(
          `Suppression impossible : ${totalDocs} ${label} y font référence. Désactivez plutôt cet élément.`,
          409,
          null,
          true,
        );
      }
    }
  };
}
