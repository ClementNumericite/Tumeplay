import { mkdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { collectMedia } from "./extract/extract";
import type { LegacySnapshot, MediaRef } from "./snapshot";

export interface FetchMediaOptions {
  snapshot: LegacySnapshot;
  baseUrl: string;
  outDir: string;
  concurrency?: number;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export interface FetchMediaReport {
  total: number;
  downloaded: number;
  skipped: number;
  failed: { legacyId: number; url: string; error: string }[];
}

const MIME_EXTENSIONS: Readonly<Record<string, string>> = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "image/svg+xml": ".svg",
  "audio/mpeg": ".mp3",
  "audio/mp4": ".m4a",
  "audio/x-m4a": ".m4a",
  "audio/wav": ".wav",
  "audio/ogg": ".ogg",
};

export function mediaFileName(ref: MediaRef): string {
  let extension = "";
  try {
    extension = extname(new URL(ref.url, "http://legacy.invalid").pathname).toLowerCase();
  } catch {
    extension = "";
  }
  if (!/^\.[a-z0-9]{1,8}$/.test(extension)) {
    extension = (ref.mime === null ? undefined : MIME_EXTENSIONS[ref.mime.toLowerCase()]) ?? "";
  }
  return `${ref.legacyId}${extension}`;
}

export function mediaUrl(ref: MediaRef, baseUrl: string): string {
  return new URL(ref.url, baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`).toString();
}

async function exists(path: string): Promise<boolean> {
  try {
    return (await stat(path)).size > 0;
  } catch {
    return false;
  }
}

/** Downloads every media file referenced by the snapshot to `<outDir>/<legacyId><ext>`. */
export async function fetchMedia(options: FetchMediaOptions): Promise<FetchMediaReport> {
  const base = new URL(options.baseUrl);
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    throw new Error("--base-url must be an http(s) origin");
  }
  const fetchImpl = options.fetchImpl ?? fetch;
  const refs = collectMedia(options.snapshot);
  const concurrency = Math.max(1, Math.min(options.concurrency ?? 4, 16));
  const report: FetchMediaReport = { total: refs.length, downloaded: 0, skipped: 0, failed: [] };
  await mkdir(options.outDir, { recursive: true });

  let next = 0;
  const worker = async () => {
    while (next < refs.length) {
      const ref = refs[next] as MediaRef;
      next += 1;
      const target = join(options.outDir, mediaFileName(ref));
      if (await exists(target)) {
        report.skipped += 1;
        continue;
      }
      const url = mediaUrl(ref, options.baseUrl);
      const partial = `${target}.part`;
      try {
        const response = await fetchImpl(url, {
          signal: AbortSignal.timeout(options.timeoutMs ?? 60_000),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        await writeFile(partial, Buffer.from(await response.arrayBuffer()));
        await rename(partial, target);
        report.downloaded += 1;
      } catch (error) {
        await rm(partial, { force: true });
        report.failed.push({ legacyId: ref.legacyId, url, error: (error as Error).message });
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  report.failed.sort((a, b) => a.legacyId - b.legacyId);
  return report;
}
