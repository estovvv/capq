import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { main, parseArgv } from "../src/cli.ts";

async function withStore(body: (path: string) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(join(tmpdir(), "capq-"));
  try {
    await body(join(dir, "q.json"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("parseArgv separates flags from positionals", () => {
  const parsed = parseArgv(["add", "img/hero.png", "--store", "q.json", "--note", "batch one"]);
  assert.equal(parsed.command, "add");
  assert.deepEqual(parsed.args, ["img/hero.png"]);
  assert.equal(parsed.store, "q.json");
  assert.equal(parsed.note, "batch one");
  assert.equal(parsed.json, false);
});

test("parseArgv rejects flags without a value", () => {
  assert.throws(() => parseArgv(["list", "--store"]), /missing value for --store/);
});

test("add, status and list work against a temp store", async () => {
  await withStore(async (path) => {
    assert.equal(await main(["add", "img/hero.png", "--store", path]), 0);
    assert.equal(await main(["status", "hero.png", "running", "--store", path]), 0);
    assert.equal(await main(["list", "--status", "running", "--store", path]), 0);
    const saved = JSON.parse(await readFile(path, "utf8"));
    assert.equal(saved.jobs.length, 1);
    assert.equal(saved.jobs[0].status, "running");
    assert.equal(saved.jobs[0].attempts, 1);
  });
});

test("unknown states exit with code two", async () => {
  await withStore(async (path) => {
    assert.equal(await main(["status", "img/hero.png", "nope", "--store", path]), 2);
    assert.equal(await main(["list", "--status", "nope", "--store", path]), 2);
  });
});
