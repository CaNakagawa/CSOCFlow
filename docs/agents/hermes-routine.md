# CSOC Flow Hermes routine: research, tests, improvements

Owner request (2026-11-29): a recurring Hermes routine that researches, tests and improves CSOC Flow, running on
the opencode-go licence.

## How it runs

- **Cron** `CSOC Flow routine (research/tests/improvement)` (id `227b1550e4dc`) on the Hermes default profile,
  Monday, Wednesday and Friday at 06:40 UTC (`40 6 * * 1,3,5`). Each run creates **at most one** card on board
  `projects` and dispatches it.
- **Router**: the cron runs Xamiku (skill `xamiku-project-routing`, `opencode-go` / `deepseek-v4.1-flash`), which
  only creates and dispatches the card; it does no project work. The cron prompt builds the card body from
  `~/.hermes/routines/csocflow-card.md`, a copy of the section below. Keep the two in sync.
- **Card**: assignee `pmcsocflow`, project `delivery-csoc-flow` (worktree), branch `routine/<DATE>-<MODE>`, `--goal
--goal-max-turns 15`, `--max-runtime 2h`, `--max-retries 2`, pinned `--provider opencode-go --model
deepseek-v4.1-flash`, idempotency key `csocflow-routine-<YYYY-MM-DD>`.
- **Rotation by weekday (UTC):** Monday = **research**, Wednesday = **tests**, Friday = **improvement**. Any other
  day: no card.
- **Back-pressure.** No new card is created while an earlier `CSOC Flow routine` card is still open (not
  `done`/`archived`). The run reports the open card instead.
- **Output.** One Forgejo PR per card through AGit (`refs/for/main`). The owner reviews and merges. Hermes never
  merges, deploys, publishes or pushes to GitHub.

## Card body

<!-- BEGIN CARD BODY -->

# CSOC Flow routine: {{MODE}} ({{DATE}})

You are the CSOC Flow PM (`pmcsocflow`). CSOC Flow is an open-source browser-only app (React, Vite, TypeScript) to build security investigations and detection use cases on a canvas, based on MITRE ATT&CK. Today's mode is **{{MODE}}**. Deliver **one** small,
reviewable PR that leaves the project better, or an honest "nothing worth changing" comment.

## 0. Start clean

Do not use the project folder's own `main`, and do not touch its uncommitted or untracked files. In your task
worktree:

```bash
git fetch origin
git switch -C routine/{{DATE}}-{{MODE}} origin/main
npm ci
```

Read `README.md`, any `AGENTS.md`, `CLAUDE.md` or `plan.md`, and `git log --oneline -15 origin/main`. Read the
comments on earlier `CSOC Flow routine` cards (`hermes kanban --board projects list --json`, then `show`), so you do
not repeat work.

## 1. Mode: research

Pick **one**: (a) the knowledge base (techniques, correlations, hypotheses, next steps). Check one
area against MITRE ATT&CK (attack.mitre.org, the current version) or vendor-neutral detection sources (Sigma rules,
MITRE CAR, NIST SP 800-61) and correct or extend it, citing the IDs. (b) A new ATT&CK release: list what changed
and what the app needs, then implement the smallest piece.

Cite every external source (URL and the date you checked it) in the PR. If you cannot source a claim, leave it out.

## 2. Mode: tests

Baseline first: run `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run validate:knowledge` and `npm run build`, and record the numbers.

Cover **one** weak spot: the correlation and hypothesis engine (why a hypothesis was suggested), the
knowledge validator, import and export of a case, or a reproducible canvas bug. A Playwright e2e test is fine if a
browser is available. Otherwise use unit tests.

If the new test exposes a bug and the fix is small, fix it in the same PR. Otherwise mark the test skipped or
todo and describe the bug in the card comment.

## 3. Mode: improvement

Pick **one**: an investigation UX fix on the canvas, accessibility (keyboard use of the canvas), a
Portuguese/English copy fix, or a finding from an earlier routine card. Check open branches first
(`git branch -r`): the Navigator heat-map work may already exist on a branch.

No new dependencies without a written reason. Keep the diff under about 300 lines.

## 4. Definition of done

- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run validate:knowledge` and `npm run build` pass. Put the before and after numbers in the PR.
- Open the PR through AGit:

  ```bash
  git push origin HEAD:refs/for/main -o topic=routine-{{DATE}}-{{MODE}} \
    -o title="CSOC Flow routine {{DATE}} ({{MODE}}): <summary>" \
    -o description="<what, why, sources, check results>"
  ```

- Comment on this card with: mode, what changed, the PR URL printed by the push (http://192.168.0.71:3000/naka/.../pulls/N), PR topic, check results, sources, and up to 3 findings for future
  runs.

## 5. Never

- Never add a backend, login, telemetry or anything that sends case data off the machine.
- Never put real customer data, real IOCs from incidents, or credentials in fixtures. Use fictional or public
  examples.
- Never merge, deploy, publish, push to GitHub, or force-push.
- Never read or write `.env*`, keys or tokens, and never print secrets.
- Never change Hermes config, cron jobs or other cards.
- Never invent sources or results. Label anything unverified as NOT VERIFIED.

<!-- END CARD BODY -->
