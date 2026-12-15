import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, PayloadRequest } from "payload";

/** Cache tag of the public data read from a collection (see src/server/contenus.ts). */
export function collectionTag(slug: string): string {
  return `collection_${slug}`;
}

async function expire(slug: string, req: PayloadRequest): Promise<void> {
  if (req.context.disableRevalidate) return;
  try {
    const { revalidateTag } = await import("next/cache");
    revalidateTag(collectionTag(slug), { expire: 0 });
  } catch (error) {
    // Outside a Next.js request (seed, scripts, tests) there is no cache to expire.
    req.payload.logger.debug(`revalidateTag(${slug}) skipped: ${(error as Error).message}`);
  }
}

const afterChange: CollectionAfterChangeHook = async ({ collection, doc, req }) => {
  await expire(collection.slug, req);
  return doc;
};

const afterDelete: CollectionAfterDeleteHook = async ({ collection, doc, req }) => {
  await expire(collection.slug, req);
  return doc;
};

/** Spread into a collection's `hooks` so the public pages show back-office edits on the next request. */
export const revalidateCollection = { afterChange: [afterChange], afterDelete: [afterDelete] };
