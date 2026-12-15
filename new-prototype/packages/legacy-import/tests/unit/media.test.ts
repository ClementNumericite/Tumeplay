import { createServer, type Server } from "node:http";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fetchMedia, mediaFileName, mediaUrl } from "../../src/media";
import { mediaRef, sampleSnapshot } from "./fixtures";

describe("mediaFileName", () => {
  it.each([
    [mediaRef(1, "/uploads/a.PNG"), "1.png"],
    [mediaRef(2, "/uploads/a.MP3?x=1", "audio/mpeg"), "2.mp3"],
    [mediaRef(3, "/uploads/sans-extension", "audio/x-m4a"), "3.m4a"],
    [mediaRef(4, "/uploads/sans-extension", null), "4"],
    [mediaRef(5, "https://cdn.exemple.org/x/b.jpeg"), "5.jpeg"],
    [mediaRef(6, "/uploads/../../etc/passwd"), "6.png"],
    [mediaRef(7, "/uploads/x.verylongextension", "image/webp"), "7.webp"],
  ])("%#", (ref, expected) => expect(mediaFileName(ref)).toBe(expected));
});

describe("mediaUrl", () => {
  it("resolves relative URLs against the origin and keeps absolute ones", () => {
    expect(mediaUrl(mediaRef(1, "/uploads/a.png"), "https://legacy.exemple.org")).toBe(
      "https://legacy.exemple.org/uploads/a.png",
    );
    expect(mediaUrl(mediaRef(1, "uploads/a.png"), "https://legacy.exemple.org/api")).toBe(
      "https://legacy.exemple.org/api/uploads/a.png",
    );
    expect(
      mediaUrl(mediaRef(1, "https://cdn.exemple.org/a.png"), "https://legacy.exemple.org"),
    ).toBe("https://cdn.exemple.org/a.png");
  });
});

describe("fetchMedia against a local server", () => {
  let server: Server;
  let baseUrl: string;
  const requests: string[] = [];
  let active = 0;
  let maxActive = 0;

  beforeAll(async () => {
    server = createServer((request, response) => {
      requests.push(request.url ?? "");
      active += 1;
      maxActive = Math.max(maxActive, active);
      setTimeout(() => {
        active -= 1;
        if (request.url === "/uploads/p.jpg") {
          response.writeHead(404).end("missing");
          return;
        }
        response.writeHead(200, { "content-type": "application/octet-stream" });
        response.end(`content of ${request.url}`);
      }, 20);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (address === null || typeof address === "string") throw new Error("no address");
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it("downloads each referenced file once, skips existing files and reports failures", async () => {
    const outDir = mkdtempSync(join(tmpdir(), "media-"));
    writeFileSync(join(outDir, "11.mp3"), "already here");
    const report = await fetchMedia({
      snapshot: sampleSnapshot(),
      baseUrl,
      outDir,
      concurrency: 2,
    });
    expect(report).toEqual({
      total: 4,
      downloaded: 2,
      skipped: 1,
      failed: [{ legacyId: 13, url: `${baseUrl}/uploads/p.jpg`, error: "HTTP 404" }],
    });
    expect(readdirSync(outDir).sort()).toEqual(["10.png", "11.mp3", "12.m4a"]);
    expect(readFileSync(join(outDir, "10.png"), "utf8")).toBe("content of /uploads/theme.png");
    expect(readFileSync(join(outDir, "11.mp3"), "utf8")).toBe("already here");
    expect(requests.sort()).toEqual([
      "/uploads/p.jpg",
      "/uploads/sans-extension",
      "/uploads/theme.png",
    ]);
    expect(maxActive).toBeLessThanOrEqual(2);

    requests.length = 0;
    const second = await fetchMedia({ snapshot: sampleSnapshot(), baseUrl, outDir });
    expect(second).toMatchObject({ downloaded: 0, skipped: 3 });
    expect(requests).toEqual(["/uploads/p.jpg"]);
  });

  it("reports unreachable hosts as failures", async () => {
    const outDir = mkdtempSync(join(tmpdir(), "media-"));
    const report = await fetchMedia({
      snapshot: sampleSnapshot(),
      baseUrl: "http://127.0.0.1:1",
      outDir,
      timeoutMs: 2000,
    });
    expect(report.failed).toHaveLength(4);
    expect(readdirSync(outDir)).toEqual([]);
  });

  it("refuses a non-http base URL", async () => {
    await expect(
      fetchMedia({ snapshot: sampleSnapshot(), baseUrl: "file:///etc", outDir: tmpdir() }),
    ).rejects.toThrow("http(s)");
  });
});
