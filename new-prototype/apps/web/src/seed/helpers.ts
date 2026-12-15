import { existsSync } from "node:fs";
import path from "node:path";
import type {
  CollectionSlug,
  DataFromCollectionSlug,
  Payload,
  RequiredDataFromCollectionSlug,
  Where,
} from "payload";

export type SeedStats = Record<string, { crees: number; existants: number }>;

export class Seeder {
  readonly stats: SeedStats = {};

  constructor(readonly payload: Payload) {}

  private count(collection: string, created: boolean) {
    const entry = (this.stats[collection] ??= { crees: 0, existants: 0 });
    if (created) entry.crees += 1;
    else entry.existants += 1;
  }

  async findOrCreate<S extends CollectionSlug>(
    collection: S,
    where: Where,
    data: () => RequiredDataFromCollectionSlug<S> | Promise<RequiredDataFromCollectionSlug<S>>,
    filePath?: string,
  ): Promise<DataFromCollectionSlug<S>> {
    const found = await this.payload.find({
      collection,
      where,
      limit: 1,
      depth: 0,
      pagination: false,
    });
    const existing = found.docs[0];
    if (existing) {
      this.count(collection, false);
      return existing as DataFromCollectionSlug<S>;
    }
    const created = await this.payload.create({
      collection,
      data: await data(),
      depth: 0,
      filePath,
      context: { disableRevalidate: true },
    });
    this.count(collection, true);
    return created as DataFromCollectionSlug<S>;
  }

  async media(filePath: string, alt: string | null): Promise<number | null> {
    if (!existsSync(filePath)) return null;
    const filename = path.basename(filePath);
    const doc = await this.findOrCreate(
      "media",
      { filename: { equals: filename } },
      () => ({ alt }),
      filePath,
    );
    return doc.id;
  }
}
