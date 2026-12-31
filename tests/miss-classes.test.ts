import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";

test("the miss-class check passes on this repository", () => {
  const run = spawnSync(process.execPath, ["scripts/check-miss-classes.mjs"], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr || run.stdout);
  assert.match(run.stdout, /All miss-class checks passed/);
});
