import { type ChildProcess, spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { env, webRoot } from "./env";

export type AppEnv = Record<string, string>;

/** Runs a command in apps/web, its output appended to `<logDir>/<label>.log`; rejects on a non-zero exit. */
export async function run(label: string, command: string, args: string[], appEnv: AppEnv) {
  await mkdir(env.logDir, { recursive: true });
  const logPath = resolve(env.logDir, `${label}.log`);
  const log = createWriteStream(logPath, { flags: "a" });
  const child = spawn(command, args, {
    cwd: webRoot,
    env: appEnv,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.pipe(log);
  child.stderr.pipe(log);
  const code = await new Promise<number | null>((done, fail) => {
    child.once("error", fail);
    child.once("close", done);
  });
  log.end();
  if (code !== 0) throw new Error(`[e2e] ${label} failed (exit ${code}), see ${logPath}`);
}

/**
 * `next build` rewrites apps/web/next-env.d.ts (git-ignored, absent from a fresh clone) to point at
 * its own dist folder: an existing file is put back so the developer's editor keeps its route types.
 */
export async function buildApp(appEnv: AppEnv): Promise<void> {
  const nextEnvPath = resolve(webRoot, "next-env.d.ts");
  const nextEnv = await readFile(nextEnvPath, "utf8").catch(() => null);
  try {
    await run("build", "pnpm", ["exec", "next", "build"], appEnv);
  } finally {
    if (nextEnv !== null && (await readFile(nextEnvPath, "utf8")) !== nextEnv) {
      await writeFile(nextEnvPath, nextEnv);
    }
  }
}

export async function isAnswering(url: string): Promise<boolean> {
  try {
    await fetch(url, { signal: AbortSignal.timeout(2_000) });
    return true;
  } catch {
    return false;
  }
}

/** Starts `next start` in its own process group, so that stopping it also stops its children. */
export async function startApp(appEnv: AppEnv): Promise<() => Promise<void>> {
  if (await isAnswering(env.baseURL)) {
    throw new Error(
      `[e2e] Something already answers on ${env.baseURL}: stop it, or set E2E_PORT to a free port.`,
    );
  }
  await mkdir(env.logDir, { recursive: true });
  const log = createWriteStream(resolve(env.logDir, "server.log"), { flags: "a" });
  const child: ChildProcess = spawn(
    resolve(webRoot, "node_modules/.bin/next"),
    ["start", "--port", String(env.port)],
    { cwd: webRoot, env: appEnv, detached: true, stdio: ["ignore", "pipe", "pipe"] },
  );
  child.stdout?.pipe(log);
  child.stderr?.pipe(log);
  const exited = new Promise<void>((done) => child.once("exit", () => done()));

  const stop = async () => {
    if (child.exitCode === null && child.pid !== undefined) {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {
        // Already gone.
      }
      const killed = await Promise.race([
        exited.then(() => true),
        new Promise<boolean>((done) => setTimeout(() => done(false), 10_000)),
      ]);
      if (!killed) process.kill(-child.pid, "SIGKILL");
    }
    log.end();
  };

  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) break;
    const health = await fetch(`${env.baseURL}/api/health`, { signal: AbortSignal.timeout(5_000) })
      .then((response) => response.ok)
      .catch(() => false);
    if (health) return stop;
    await new Promise((done) => setTimeout(done, 500));
  }
  await stop();
  throw new Error(`[e2e] The application did not start, see ${resolve(env.logDir, "server.log")}`);
}
