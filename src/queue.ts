import { createHash } from "node:crypto";
import { basename } from "node:path";
import type { Job, JobStatus, Store } from "./store.ts";

export const STATUSES: JobStatus[] = ["queued", "running", "done", "failed"];

const TRANSITIONS: Record<JobStatus, JobStatus[]> = {
  queued: ["running", "failed"],
  running: ["done", "failed"],
  failed: ["queued"],
  done: [],
};

export function isStatus(value: string): value is JobStatus {
  return (STATUSES as string[]).includes(value);
}

export function jobId(source: string, salt: number): string {
  const digest = createHash("sha256").update(`${source}:${salt}`).digest("hex");
  return digest.slice(0, 10);
}

export function normalizeSource(source: string): string {
  const trimmed = source.trim().replaceAll("\\", "/");
  if (trimmed.length === 0) throw new Error("source path is empty");
  return trimmed;
}

export interface AddResult {
  added: Job[];
  skipped: string[];
}

export function addJobs(store: Store, sources: string[], now: Date, note = ""): AddResult {
  const known = new Set(store.jobs.map((job) => job.source));
  const added: Job[] = [];
  const skipped: string[] = [];
  for (const raw of sources) {
    const source = normalizeSource(raw);
    if (known.has(source)) {
      skipped.push(source);
      continue;
    }
    const stamp = now.toISOString();
    const job: Job = {
      id: jobId(source, store.jobs.length),
      source,
      status: "queued",
      attempts: 0,
      note,
      createdAt: stamp,
      updatedAt: stamp,
    };
    known.add(source);
    store.jobs.push(job);
    added.push(job);
  }
  return { added, skipped };
}

export function findJob(store: Store, ref: string): Job | undefined {
  return store.jobs.find(
    (job) => job.id === ref || job.source === ref || basename(job.source) === ref,
  );
}

export function canTransition(from: JobStatus, to: JobStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function setStatus(job: Job, next: JobStatus, now: Date): Job {
  if (job.status === next) return job;
  if (!canTransition(job.status, next)) {
    throw new Error(`cannot move ${job.id} from ${job.status} to ${next}`);
  }
  job.status = next;
  job.updatedAt = now.toISOString();
  if (next === "running") job.attempts += 1;
  return job;
}

export interface Stats {
  total: number;
  byStatus: Record<JobStatus, number>;
}

export function stats(store: Store): Stats {
  const byStatus: Record<JobStatus, number> = { queued: 0, running: 0, done: 0, failed: 0 };
  for (const job of store.jobs) byStatus[job.status] += 1;
  return { total: store.jobs.length, byStatus };
}
