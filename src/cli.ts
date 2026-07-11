#!/usr/bin/env node
import { pathToFileURL } from "node:url";
import { STATUSES, addJobs, findJob, isStatus, setStatus, stats } from "./queue.ts";
import { loadStore, resolveStorePath, saveStore } from "./store.ts";

const USAGE = [
  "usage: capq <command> [options]",
  "",
  "commands:",
  "  add <source...>       queue caption jobs",
  "  list                  print jobs, filter with --status",
  "  status <ref> <state>  move a job to another state",
  "  stats                 count jobs per state",
  "",
  "options:",
  "  --store <path>    JSON store file (default capq.json)",
  "  --status <state>  filter for list",
  "  --note <text>     note stored on added jobs",
  "  --json            machine readable output",
].join("\n");

export interface Parsed {
  command: string;
  store: string;
  status?: string;
  note: string;
  json: boolean;
  args: string[];
}

export function parseArgv(argv: string[]): Parsed {
  const parsed: Parsed = { command: "", store: "capq.json", note: "", json: false, args: [] };
  const rest: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--json") {
      parsed.json = true;
      continue;
    }
    if (token === "--store" || token === "--status" || token === "--note") {
      const value = argv[index + 1];
      if (value === undefined) throw new Error(`missing value for ${token}`);
      if (token === "--store") parsed.store = value;
      if (token === "--status") parsed.status = value;
      if (token === "--note") parsed.note = value;
      index += 1;
      continue;
    }
    rest.push(token);
  }
  parsed.command = rest[0] ?? "";
  parsed.args = rest.slice(1);
  return parsed;
}

export async function run(parsed: Parsed, now: Date = new Date()): Promise<number> {
  const path = resolveStorePath(parsed.store);
  const store = await loadStore(path);

  if (parsed.command === "add") {
    if (parsed.args.length === 0) {
      console.error("add needs at least one source path");
      return 2;
    }
    const result = addJobs(store, parsed.args, now, parsed.note);
    await saveStore(path, store);
    for (const job of result.added) console.log(`${job.id} queued ${job.source}`);
    for (const source of result.skipped) console.log(`skipped ${source} (already in store)`);
    return 0;
  }

  if (parsed.command === "list") {
    if (parsed.status !== undefined && !isStatus(parsed.status)) {
      console.error(`unknown state ${parsed.status}`);
      return 2;
    }
    const rows = parsed.status === undefined
      ? store.jobs
      : store.jobs.filter((job) => job.status === parsed.status);
    if (parsed.json) {
      console.log(JSON.stringify(rows, null, 2));
      return 0;
    }
    if (rows.length === 0) console.log("no jobs");
    for (const job of rows) console.log(`${job.id} ${job.status.padEnd(7)} ${job.source}`);
    return 0;
  }

  if (parsed.command === "status") {
    const [ref, next] = parsed.args;
    if (ref === undefined || next === undefined) {
      console.error("status needs a job reference and a state");
      return 2;
    }
    if (!isStatus(next)) {
      console.error(`unknown state ${next}`);
      return 2;
    }
    const job = findJob(store, ref);
    if (job === undefined) {
      console.error(`no job matches ${ref}`);
      return 1;
    }
    setStatus(job, next, now);
    await saveStore(path, store);
    console.log(`${job.id} ${job.status}`);
    return 0;
  }

  if (parsed.command === "stats") {
    const summary = stats(store);
    if (parsed.json) {
      console.log(JSON.stringify(summary, null, 2));
      return 0;
    }
    console.log(`total ${summary.total}`);
    for (const state of STATUSES) console.log(`${state.padEnd(7)} ${summary.byStatus[state]}`);
    return 0;
  }

  console.error(USAGE);
  return 2;
}

export async function main(argv: string[]): Promise<number> {
  try {
    return await run(parseArgv(argv));
  } catch (error) {
    console.error((error as Error).message);
    return 1;
  }
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
