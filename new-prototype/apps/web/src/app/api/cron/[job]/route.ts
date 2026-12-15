import { env } from "@/env";
import { isJobSlug, JOB_SLUGS } from "@/jobs";
import { hasCronBearer } from "@/jobs/auth";
import { getPayload } from "@/server/payload";

export const dynamic = "force-dynamic";

const json = (status: number, body: Record<string, unknown>) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

/** For platforms without a worker: queues the task on Payload's jobs queue and runs it now. */
export async function POST(
  request: Request,
  context: { params: Promise<{ job: string }> },
): Promise<Response> {
  if (!env.CRON_SECRET) return json(503, { message: "Les tâches planifiées sont désactivées." });
  if (!hasCronBearer(request.headers.get("authorization"), env.CRON_SECRET)) {
    return json(401, { message: "Non autorisé." });
  }
  const { job } = await context.params;
  if (!isJobSlug(job)) {
    return json(404, { message: "Tâche inconnue.", taches: [...JOB_SLUGS] });
  }
  const payload = await getPayload();
  const queued = await payload.jobs.queue({ task: job, input: {} });
  await payload.jobs.runByID({ id: queued.id });
  const done = await payload.findByID({
    collection: "payload-jobs",
    id: queued.id,
    depth: 0,
    disableErrors: true,
  });
  const failed = !done || done.hasError === true || !done.completedAt;
  const runs = (
    done?.taskStatus as Record<string, Record<string, { output?: { resultat?: unknown } }>> | null
  )?.[job];
  const resultat = runs ? Object.values(runs)[0]?.output?.resultat : undefined;
  return json(failed ? 500 : 200, {
    tache: job,
    statut: failed ? "echec" : "termine",
    ...(resultat && typeof resultat === "object" ? resultat : {}),
  });
}
