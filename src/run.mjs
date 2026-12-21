// Night runner: cycles the Omega team until the time budget ends.
// State is checkpointed every step, so kill it mid-job and restart: processed
// issues are never re-fixed (the pull-the-plug test).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildTeam } from "./agents.mjs";
import { FIXTURE_GATE, FIXTURE_ISSUES } from "./fixture.mjs";
import { SonarClient } from "./sonar.mjs";
import { RunState } from "./state.mjs";
import { runTirionFix } from "./tirion.mjs";

const args = Object.fromEntries(process.argv.slice(2).map((a, i, all) =>
  a.startsWith("--") ? [a.slice(2), all[i + 1]?.startsWith("--") || all[i + 1] === undefined ? true : all[i + 1]] : []).filter((x) => x.length));
const fixtureMode = args.fixture === true;
const hours = Number(args.hours ?? 0);
const maxCycles = Number(args.cycles ?? (hours > 0 ? Infinity : 1));
const intervalMs = Number(args["interval-seconds"] ?? Number(args["interval-minutes"] ?? 15) * 60) * 1000;
const runDir = args.dir ?? join(process.cwd(), "runs", new Date().toISOString().slice(0, 10));
const state = new RunState(runDir);
const deadline = hours > 0 ? Date.now() + hours * 3600_000 : Infinity;

const projectKey = process.env.SONAR_PROJECT_KEY ?? "";
if (!fixtureMode && !projectKey) {
  console.error("SONAR_PROJECT_KEY is required for a real run (or pass --fixture for the offline demo).");
  process.exit(2);
}
const sonar = new SonarClient({
  baseUrl: process.env.SONAR_HOST_URL ?? "https://sonarcloud.io",
  token: process.env.SONAR_TOKEN ?? "",
  organization: process.env.SONAR_ORGANIZATION ?? ""
});
const { workflow, runner } = buildTeam({
  sonar, projectKey, branch: process.env.SONAR_BRANCH ?? "main", state,
  fixture: fixtureMode ? { issues: FIXTURE_ISSUES, gate: FIXTURE_GATE } : null,
  fixIssue: fixtureMode
    ? async () => ({ ok: false, reason: "fixture mode: Tirion not invoked on fixture data" })
    : (issue) => runTirionFix(issue, { cwd: process.env.TARGET_REPO ?? process.cwd() })
});

state.log("run.start", { fixture: fixtureMode, hours, intervalMs, resumedCycles: state.state.cycles, dir: runDir });
let cycle = state.state.cycles;
while (cycle < maxCycles && Date.now() < deadline) {
  cycle += 1;
  const result = await runner.run(workflow, { input: { cycle } });
  state.state.cycles = cycle;
  state.save();
  state.log("cycle.done", { cycle, status: result.status ?? "unknown" });
  const report = [
    `# Sonar Night Watch — morning report`, ``,
    `- Started: ${state.state.startedAt}`, `- Cycles completed: ${cycle}`,
    `- Quality gate: ${state.state.gate ?? "unknown"}`,
    `- Fixed by Tirion: ${state.state.fixed.length ? state.state.fixed.join(", ") : "none"}`,
    `- Skipped: ${state.state.skipped.map((s) => `${s.key} (${s.reason})`).join("; ") || "none"}`,
    `- Needs a human: ${state.state.human.map((h) => `${h.key} ${h.rule} ${h.severity} — ${h.reason}`).join("; ") || "none"}`,
    ``, `Nothing was merged automatically. The SonarQube quality gate decides what lands.`
  ].join("\n");
  writeFileSync(join(runDir, "morning-report.md"), report);
  if (cycle < maxCycles && Date.now() + intervalMs < deadline) {
    state.log("sleep", { untilNextCycleMs: intervalMs });
    await new Promise((r) => setTimeout(r, intervalMs));
  } else if (cycle < maxCycles && hours > 0) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) break;
    state.log("sleep.final", { remainingMs: remaining });
    await new Promise((r) => setTimeout(r, remaining));
    break;
  }
}
state.log("run.end", { cycles: cycle, fixed: state.state.fixed.length, skipped: state.state.skipped.length, human: state.state.human.length });
console.log(`Morning report: ${join(runDir, "morning-report.md")}`);
