import type { JobsConfig, TaskConfig } from "payload";
import { env } from "../env";
import { hasCronBearer } from "./auth";

export const JOB_SLUGS = ["rappels-veille", "suivi-commandes", "purge"] as const;
export type JobSlug = (typeof JOB_SLUGS)[number];

export function isJobSlug(value: string): value is JobSlug {
  return (JOB_SLUGS as readonly string[]).includes(value);
}

type JobIo = { input: object; output: { resultat: Record<string, unknown> } };

/** Runners are imported lazily: they reach the Payload instance, which imports this config. */
export async function runJob(slug: JobSlug, now?: Date): Promise<Record<string, unknown>> {
  switch (slug) {
    case "rappels-veille":
      return (await import("./rappels-veille")).runRappelsVeille({ now });
    case "suivi-commandes":
      return (await import("./suivi-commandes")).runSuiviCommandes({ now });
    case "purge":
      return (await import("./purge")).runPurge({ now });
  }
}

const task = (slug: JobSlug, label: string, cron: string): TaskConfig<JobIo> => ({
  slug,
  label,
  retries: 1,
  outputSchema: [{ name: "resultat", type: "json" }],
  schedule: [{ cron, queue: "default" }],
  handler: async () => ({ output: { resultat: await runJob(slug) } }),
});

// Schedules are in UTC: 03:30 UTC is 00:30 in Guyane.
export const jobs: JobsConfig = {
  tasks: [
    task("rappels-veille", "Rappels SMS de la veille", "5 * * * *"),
    task(
      "suivi-commandes",
      "Suivi des commandes (liens expirés, non venus, expirées)",
      "15 * * * *",
    ),
    task("purge", "Purge des données (durées de conservation)", "30 3 * * *"),
  ],
  deleteJobOnComplete: false,
  access: {
    run: ({ req }) =>
      (req.user?.collection === "users" && req.user.role === "admin") ||
      hasCronBearer(req.headers.get("authorization"), env.CRON_SECRET),
    queue: ({ req }) => req.user?.collection === "users" && req.user.role === "admin",
    cancel: ({ req }) => req.user?.collection === "users" && req.user.role === "admin",
  },
  jobsCollectionOverrides: ({ defaultJobsCollection }) => ({
    ...defaultJobsCollection,
    labels: { singular: "Tâche planifiée", plural: "Tâches planifiées" },
    access: {
      ...defaultJobsCollection.access,
      read: ({ req }) => req.user?.collection === "users" && req.user.role === "admin",
    },
    admin: { ...defaultJobsCollection.admin, hidden: false, group: "Équipe" },
  }),
};
