import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
// Headless Tirion: `tirion --prompt "..." --prompt-permission-mode fail-on-ask`.
// If Tirion or its model provider is unavailable we report that honestly and
// queue the fix for a human instead of pretending a fix happened.
export function tirionPath(env = process.env) {
  if (env.TIRION_BIN) return env.TIRION_BIN;
  const local = join(homedir(), ".local", "bin", "tirion");
  return existsSync(local) ? local : "tirion";
}
export function fixPrompt(issue) {
  return [
    `Fix exactly one SonarQube issue and nothing else.`,
    `Rule: ${issue.rule}. File: ${issue.component}. Line: ${issue.line ?? "unknown"}.`,
    `Message: ${issue.message}`,
    `Make the smallest change that resolves it, run the test suite, and stop.`,
    `Do not commit, push, or change any other file.`
  ].join("\n");
}
export function runTirionFix(issue, { cwd, timeoutMs = 15 * 60_000, bin = tirionPath(), spawnImpl = spawn } = {}) {
  return new Promise((resolve) => {
    const child = spawnImpl(bin, ["--prompt", fixPrompt(issue), "--prompt-permission-mode", "fail-on-ask", "--mode", "build"],
      { cwd, env: process.env });
    let out = "", err = "";
    const timer = setTimeout(() => { child.kill("SIGKILL"); }, timeoutMs);
    child.stdout?.on("data", (d) => { out += d; });
    child.stderr?.on("data", (d) => { err += d; });
    child.on("error", (e) => { clearTimeout(timer); resolve({ ok: false, reason: `tirion unavailable: ${e.message}` }); });
    child.on("close", (code) => {
      clearTimeout(timer);
      const text = `${out}\n${err}`;
      if (/provider is not configured|no model|not configured|sign in/i.test(text)) {
        resolve({ ok: false, reason: "tirion model provider not configured", output: text.slice(-500) });
      } else {
        resolve({ ok: code === 0, reason: code === 0 ? "tirion completed" : `tirion exited ${code}`, output: text.slice(-500) });
      }
    });
  });
}
