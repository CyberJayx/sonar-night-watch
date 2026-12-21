# Demo video script (≤3 minutes)

1. (0:00) Tirion building: terminal session in this repo, prompt asking Tirion
   to add/extend a feature; show it editing + tests passing. Record the real
   session on Dec 21 — do not stage it.
2. (0:45) The crew: `npm run demo` (fixture, labelled) then the real run log
   tail: scan → fix.start → fix.done lines with timestamps from the 6h run.
3. (1:30) Morning report on screen: fixed / skipped / needs-a-human / gate.
4. (2:00) Pull-the-plug: start a run, `kill -9` mid-cycle, restart, show it
   resumes from checkpoint and does not re-fix processed issues.
5. (2:40) SonarQube Cloud project page: quality gate passing on main.
