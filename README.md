# Sonar Night Watch

An Omega agent team that works the night shift on code quality: it reads open
SonarQube issues, hands only narrowly-allowlisted mechanical fixes to Tirion
(Sonar's coding agent) headlessly, sends every security finding to a human
list, and writes a morning report. Nothing merges automatically — the
SonarQube quality gate decides what lands.

Built for the WeMakeDevs **Night Shift** hackathon (Dec 17–23, 2026):
agents run on **Omega** (`@future-agi/omega-core`), fixes are made with
**Tirion**, and **SonarQube Cloud** checks every change.

> Status note (honest): Tirion 0.5.0.983 is installed and signature-verified
> on the build machine, but its model provider is not configured yet
> (needs a ChatGPT/Copilot sign-in or a free-tier API key; the machine has
> ~1 GiB RAM free, too little for a useful local model). Until that sign-in
> happens, the Fixer detects the missing provider, skips the fix, and says
> so in the report — it never pretends a fix happened. The Tirion build
> session for this repo is recorded in `docs/TIRION-SESSION.md` once run.

## The crew

1. **Scanner** (Omega tool step) — pulls open issues + security hotspots from
   the SonarQube Web API (`issues/search`, `hotspots/search`,
   `qualitygates/project_status`), triages severity-first.
2. **Fixer** (Omega tool step) — takes at most one issue per cycle, only from
   a conservative allowlist of mechanical rules (unused imports/variables,
   duplicate imports, `var`→`let/const`, optional-chain/nullish-coalescing).
   Vulnerabilities and security hotspots are **never** auto-fixed. The fix is
   delegated to `tirion --prompt ... --prompt-permission-mode fail-on-ask`.
3. **Reporter** (Omega agent step) — writes the morning report from the cycle
   facts: fixed, skipped and why, what needs a human, gate status. Keyless
   via Omega's scripted model; set `OMEGA_LIVE_MODEL=<vendor>:<model>` for a
   live model.

State is checkpointed to disk after every step (atomic rename) with an
append-only JSONL run log. Kill the process mid-job, restart it, and it
resumes without re-fixing processed issues — the pull-the-plug test.

## Run it

```bash
npm install            # Node >= 22.18
npm test               # 5 tests, keyless
npm run demo           # offline fixture demo (labelled fixture data, no Tirion)
cp .env.example .env   # fill SONAR_PROJECT_KEY / SONAR_TOKEN / SONAR_ORGANIZATION
npm run run:6h         # the real unattended night run: 6 hours, cycle every 15 min
```

Each run writes `runs/<date>/run-log.jsonl`, `checkpoint.json`, and
`morning-report.md`.

## Safety

- No secrets in the repo; tokens come from environment variables only and are
  never logged.
- Security findings are human-only. The auto-fix allowlist is in
  `src/queue.mjs` and is deliberately small.
- Tirion is told to fix exactly one issue, run tests, and not commit or push.
- Fixture data (`src/fixture.mjs`) is used only by `--fixture` demo/tests and
  is labelled as such everywhere it appears.

## Layout

- `src/agents.mjs` — Omega workflow (Scanner → Fixer → Reporter), checkpoint saver
- `src/sonar.mjs` — SonarQube Web API client
- `src/queue.mjs` — triage policy + safe-fix allowlist
- `src/tirion.mjs` — headless Tirion hand-off with honest failure detection
- `src/state.mjs` — crash-safe checkpoint + run log
- `src/run.mjs` — night runner (time budget, cycles, morning report)
- `docs/DEMO.md` — ≤3-minute demo script; `docs/REGISTRATION.md` — entry checklist

License: MIT.
