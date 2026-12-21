import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";

import { join } from "node:path";
import test from "node:test";
import { buildTeam } from "../src/agents.mjs";
import { FIXTURE_GATE, FIXTURE_ISSUES } from "../src/fixture.mjs";
import { triage } from "../src/queue.mjs";
import { SonarClient } from "../src/sonar.mjs";
import { RunState } from "../src/state.mjs";
import { fixPrompt } from "../src/tirion.mjs";

test("triage: security findings always go to a human, only allowlist is fixable", () => {
  const { queue, human } = triage(FIXTURE_ISSUES);
  assert.deepEqual(queue.map((i) => i.key), ["FIX-1"]);
  assert.deepEqual(human.map((i) => i.key).sort(), ["FIX-2", "FIX-3", "FIX-4"]);
});
test("sonar client builds authenticated issue/gate requests", async () => {
  const seen = [];
  const client = new SonarClient({ token: "secret-token", organization: "org1", fetchImpl: async (url, opts) => {
    seen.push({ url: String(url), auth: opts.headers.Authorization });
    return { ok: true, json: async () => String(url).includes("qualitygates")
      ? { projectStatus: { status: "OK", conditions: [] } }
      : { issues: [{ key: "A", rule: "javascript:S1481", severity: "MINOR", type: "CODE_SMELL", message: "m", component: "f", line: 1 }] } };
  }});
  assert.equal((await client.issues("proj"))[0].key, "A");
  assert.equal((await client.qualityGate("proj")).status, "OK");
  assert.ok(seen.every((s) => s.auth.startsWith("Basic ")));
  assert.ok(!seen.some((s) => s.url.includes("secret-token")));
});
test("state checkpoint survives a restart (pull-the-plug)", () => {
  const dir = mkdtempSync(join(process.cwd(), ".tmp-nightwatch-"));
  const first = new RunState(dir);
  first.markProcessed("FIX-1", "fixed"); first.state.cycles = 3; first.save();
  const resumed = new RunState(dir);
  assert.equal(resumed.isProcessed("FIX-1"), true);
  assert.equal(resumed.state.cycles, 3);
});
test("tirion prompt is single-issue and forbids committing", () => {
  const p = fixPrompt(FIXTURE_ISSUES[0]);
  assert.match(p, /exactly one/); assert.match(p, /Do not commit/);
});
test("omega workflow cycle runs scanner, fixer and reporter keylessly", async () => {
  const dir = mkdtempSync(join(process.cwd(), ".tmp-nightwatch-"));
  const state = new RunState(dir);
  const { workflow, runner } = buildTeam({
    sonar: null, projectKey: "fixture", state,
    fixture: { issues: FIXTURE_ISSUES, gate: FIXTURE_GATE },
    fixIssue: async () => ({ ok: false, reason: "fixture mode" })
  });
  const result = await runner.run(workflow, { input: { cycle: 1 } });
  assert.equal(state.state.gate, "ERROR");
  assert.equal(state.state.human.length, 3);
  assert.equal(state.isProcessed("FIX-1"), true);
  assert.ok(JSON.stringify(result).includes("Morning report"));
  const log = readFileSync(join(dir, "run-log.jsonl"), "utf8");
  assert.match(log, /"event":"scan"/); assert.match(log, /"event":"fix.done"/);
});
