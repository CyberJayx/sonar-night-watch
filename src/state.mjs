import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
// Crash-safe state: atomic rename for checkpoints, append-only JSONL for the run log.
export class RunState {
  constructor(dir) {
    this.dir = dir;
    mkdirSync(dir, { recursive: true });
    this.checkpointFile = join(dir, "checkpoint.json");
    this.logFile = join(dir, "run-log.jsonl");
    this.state = existsSync(this.checkpointFile)
      ? JSON.parse(readFileSync(this.checkpointFile, "utf8"))
      : { startedAt: new Date().toISOString(), cycles: 0, processed: {}, fixed: [], skipped: [], human: [], gate: null };
  }
  save() {
    const tmp = `${this.checkpointFile}.tmp`;
    writeFileSync(tmp, JSON.stringify(this.state, null, 2));
    renameSync(tmp, this.checkpointFile);
  }
  log(event, data = {}) {
    const line = { at: new Date().toISOString(), event, ...data };
    appendFileSync(this.logFile, `${JSON.stringify(line)}\n`);
    console.log(`[${line.at}] ${event}`, JSON.stringify(data));
    return line;
  }
  markProcessed(key, outcome) { this.state.processed[key] = outcome; this.save(); }
  isProcessed(key) { return key in this.state.processed; }
}
