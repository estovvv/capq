import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

export type JobStatus = "queued" | "running" | "done" | "failed";

export interface Job {
  id: string;
  source: string;
  status: JobStatus;
  attempts: number;
  note: string;
  createdAt: string;
  updatedAt: string;
}

export interface Store {
  version: number;
  jobs: Job[];
}

export const STORE_VERSION = 1;

export function emptyStore(): Store {
  return { version: STORE_VERSION, jobs: [] };
}

export function resolveStorePath(input: string): string {
  return resolve(process.cwd(), input);
}

export async function loadStore(path: string): Promise<Store> {
  let raw: string;
  try {
    raw = await readFile(path, "utf8");
  } catch (error) {
    if ((error as { code?: string }).code === "ENOENT") return emptyStore();
    throw error;
  }
  const parsed = JSON.parse(raw) as Partial<Store>;
  if (parsed.version !== STORE_VERSION) {
    throw new Error(`unsupported store version: ${String(parsed.version)}`);
  }
  if (!Array.isArray(parsed.jobs)) {
    throw new Error("store is missing a jobs array");
  }
  return { version: STORE_VERSION, jobs: parsed.jobs };
}

export async function saveStore(path: string, store: Store): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const temp = `${path}.${process.pid}.tmp`;
  const body = `${JSON.stringify(store, null, 2)}\n`;
  await writeFile(temp, body, "utf8");
  await rename(temp, path);
}
