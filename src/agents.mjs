// The Omega agent team: Scanner -> Fixer -> Reporter as one checkpointed workflow.
// Tools do the deterministic work (SonarQube reads, Tirion hand-off); the Reporter
// is an Omega agent step that writes the morning report from the facts only.
// Keyless by default via Omega's scripted model; set OMEGA_LIVE_MODEL=<vendor>:<model>
// (plus that vendor's key) to have a live model write the report.
import {
  AgentWorkflowRunner, OmegaRuntime, ProviderRegistry, ToolRegistry,
  agentStep, defineWorkflow, inputStep, outputStep, tool, toolStep
} from "@future-agi/omega-core";
import { liveOrScripted } from "@future-agi/omega-core/testing";
import { triage } from "./queue.mjs";

export function reporterModel() {
  return liveOrScripted({
    scripted: {
      id: "scripted-morning-reporter",
      turns: Array.from({ length: 64 }, () => (request) => {
        const facts = request.messages.findLast((m) => m.role === "user")?.content ?? "";
        return { content: `Morning report (scripted reporter, no live model configured).\n${facts}` };
      })
    },
    maxCalls: 64
  });
}
export const reporterSpec = (model) => ({
  id: "morning-reporter",
  name: "Morning Reporter",
  instructions: "Write a short morning report from the facts given: what was fixed, what was skipped and why, what needs a human, and the quality-gate status. Use every number exactly. Never invent a fix.",
  model: model.id,
  tools: []
});

export function buildTeam({ sonar, projectKey, branch = "main", state, fixIssue, fixture = null }) {
  const scanner = tool({
    name: "scan_sonarqube",
    description: "Pull open SonarQube issues and security hotspots and triage them.",
    inputSchema: { cycle: "number" },
    execute: async () => {
      const issues = fixture ? fixture.issues : [...await sonar.issues(projectKey, branch), ...await sonar.hotspots(projectKey, branch)];
      const gate = fixture ? fixture.gate : await sonar.qualityGate(projectKey, branch);
      const { queue, human } = triage(issues);
      const fresh = queue.filter((i) => !state.isProcessed(i.key));
      state.state.gate = gate.status;
      state.state.human = human.map((h) => ({ key: h.key, rule: h.rule, severity: h.severity, reason: h.reason }));
      state.save();
      state.log("scan", { issues: issues.length, fixable: fresh.length, human: human.length, gate: gate.status });
      return { total: issues.length, gate: gate.status, fixable: fresh, humanCount: human.length };
    }
  });
  const fixer = tool({
    name: "fix_next_issue",
    description: "Hand the next allowlisted issue to Tirion headless. Never merges; the quality gate decides.",
    inputSchema: { cycle: "number" },
    execute: async () => {
      // Re-scan triage from state: fix at most one issue per cycle so a crash
      // mid-fix never loses track of more than one in-flight change.
      const issues = fixture ? fixture.issues : await sonar.issues(projectKey, branch);
      const { queue } = triage(issues);
      const next = queue.find((i) => !state.isProcessed(i.key));
      if (!next) { state.log("fix", { result: "nothing fixable queued" }); return { fixed: 0, skipped: 0, note: "nothing fixable queued" }; }
      state.log("fix.start", { key: next.key, rule: next.rule });
      const result = await fixIssue(next);
      state.markProcessed(next.key, result.ok ? "fixed" : `skipped: ${result.reason}`);
      if (result.ok) state.state.fixed.push(next.key); else state.state.skipped.push({ key: next.key, reason: result.reason });
      state.save();
      state.log("fix.done", { key: next.key, ok: result.ok, reason: result.reason });
      return { fixed: result.ok ? 1 : 0, skipped: result.ok ? 0 : 1, key: next.key, reason: result.reason };
    }
  });
  const model = reporterModel();
  const workflow = defineWorkflow({
    id: "sonar-night-watch-cycle",
    name: "Sonar Night Watch cycle",
    steps: [
      inputStep(),
      toolStep("scan", "scan_sonarqube", { arguments: { cycle: "{{input.cycle}}" }, retry: { maxAttempts: 3, backoffMs: 1000 } }),
      toolStep("fix", "fix_next_issue", { arguments: { cycle: "{{input.cycle}}" } }),
      agentStep("report", reporterSpec(model), {
        input: "Cycle {{input.cycle}} facts: scanned {{nodes.scan.content.total}} open issues; quality gate {{nodes.scan.content.gate}}; {{nodes.scan.content.humanCount}} findings need a human; fixer result fixed={{nodes.fix.content.fixed}} skipped={{nodes.fix.content.skipped}} ({{nodes.fix.content.reason}})."
      }),
      outputStep("final", { inputFrom: "nodes.report.content" })
    ]
  }).workflow;
  const tools = new ToolRegistry();
  tools.register(scanner); tools.register(fixer);
  const runtime = new OmegaRuntime({ tools, providers: new ProviderRegistry().register(model) });
  const runner = new AgentWorkflowRunner({
    runtime,
    agents: [reporterSpec(model)],
    onEvent: (event) => {
      if (event.kind === "workflow.checkpointed") {
        state.state.lastCheckpoint = { phase: event.checkpoint.phase, superstep: event.checkpoint.superstep, next: event.checkpoint.nextNodeIds };
        state.save();
      }
    }
  });
  return { workflow, runner, model };
}
