# Night Shift entry checklist (deadline Wed Dec 23, 2026, 11:59pm IST = 7:29pm WAT)

John approved 2026-12-20: register + build. Identity: Cyberjay, real email
John's real email for tracking only, no full name public, no spending.

## Browser steps for the parent agent (subagent cannot browse)
1. https://www.wemakedevs.org/hackathons/nightshift — Register. Create/sign in
   WeMakeDevs account with John's real email, display name Cyberjay.
   Solo team. Screenshot/confirm "registered" state.
2. Create public GitHub repo `sonar-night-watch` under CyberJayx (started
   during hackathon window Dec 17–23), push this directory.
3. SonarQube Cloud: sign in with GitHub (may need John's OAuth approval tap),
   import the repo, select the event quality gate (do not weaken it), note
   organization + project key + project URL. Generate a token for the night
   run; store it only in env, never in the repo.
4. Tirion model: John signs in with ChatGPT/Copilot OR provides a free-tier
   API key via secure entry (`tirion auth login --setup` / `tirion auth set`).
   Then run the recorded Tirion build session (docs/TIRION-SESSION.md).
5. Star github.com/future-agi/omega (prize draw, optional).
6. Submit before Dec 23 7:29pm WAT: repo URL, SonarQube project URL (gate
   passing on main), 6-hour run log, ≤3-min demo video, feedback form.

## Schedule
- Dec 21 morning: registration + repo + SonarQube import + Tirion sign-in/build session.
- Night Dec 21→22: `npm run run:6h` unattended (log in runs/). Buffer night Dec 22→23.
- Dec 23 morning: pull-the-plug recording, demo cut, submit well before 7:29pm WAT.
