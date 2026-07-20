import assert from "node:assert/strict";
import test from "node:test";
import { addJobs, canTransition, findJob, setStatus, stats } from "../src/queue.ts";
import { emptyStore } from "../src/store.ts";

const NOW = new Date("2024-03-04T10:00:00.000Z");

function seededStore() {
  const store = emptyStore();
  addJobs(store, ["img/hero.png", "img/team.jpg"], NOW);
  return store;
}

test("addJobs queues each source once", () => {
  const store = seededStore();
  assert.equal(store.jobs.length, 2);
  const again = addJobs(store, ["img/hero.png", "img/new.png"], NOW);
  assert.deepEqual(again.skipped, ["img/hero.png"]);
  assert.equal(again.added.length, 1);
  assert.equal(again.added[0].status, "queued");
  assert.equal(again.added[0].attempts, 0);
});

test("addJobs rejects blank source strings", () => {
  const store = emptyStore();
  assert.throws(() => addJobs(store, ["   "], NOW), /source path is empty/);
});

test("setStatus follows the transition table", () => {
  const store = seededStore();
  const job = store.jobs[0];
  assert.equal(canTransition("done", "queued"), false);
  assert.equal(canTransition("failed", "queued"), true);
  setStatus(job, "running", NOW);
  assert.equal(job.attempts, 1);
  setStatus(job, "failed", NOW);
  setStatus(job, "queued", NOW);
  assert.equal(job.status, "queued");
  assert.throws(() => setStatus(job, "done", NOW), /cannot move/);
});

test("findJob matches id, path and basename", () => {
  const store = seededStore();
  const job = store.jobs[1];
  assert.equal(findJob(store, job.id), job);
  assert.equal(findJob(store, "img/team.jpg"), job);
  assert.equal(findJob(store, "team.jpg"), job);
  assert.equal(findJob(store, "missing.png"), undefined);
});

test("stats counts every state", () => {
  const store = seededStore();
  setStatus(store.jobs[0], "running", NOW);
  setStatus(store.jobs[1], "running", NOW);
  setStatus(store.jobs[1], "done", NOW);
  const summary = stats(store);
  assert.equal(summary.total, 2);
  assert.deepEqual(summary.byStatus, { queued: 0, running: 1, done: 1, failed: 0 });
});
