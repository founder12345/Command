# Status

## Implemented locally

- Windows calendar agent, encrypted phone pairing, read-only booking refresh, Web Push queue and TXT timetable preview

- Today with countdown, week strip, timed conflicts, task estimates, free blocks, reviews and foreground focus timer
- Calendar day, week, month and 14-day agenda. Desktop week grid and drag to edit one-off events in list views. Daily, weekly, monthly and A/B repeats with exception editing
- Tasks, priorities, tags, Inbox, dates, projects, objectives, milestone counts and review notes
- Manual classes, room changes, homework, exams, revision and weighted marks
- Read-only single-day ICS imports, PDF layout preview, manual class rules, duplicate checks, batch undo for unedited entries
- Local Spotlight search and deterministic English today/tomorrow capture with 24-hour times
- Encrypted local storage, export, fresh-profile restore, explicit deletion and offline application shell

## Verified

Strict type check, production build, nine automated tests including disposable PostgreSQL and Edge browser automation. Screenshots cover 390 × 844, 820 × 1024 and 1366 × 900. Edge tested create, edit, delete, completion, unlock, offline reload, objective progress and light mode. No physical iPhone, Safari or macOS test.

## Pending

- Owner confirmation of imported rules, future EPS dates, A/B resumption after each holiday and school-specific closures. Confirm preview before use. Current holiday dates cover the 2026–27 school breaks, not all public holidays.
- Subtasks, custom calendar colors, richer recurring-task history, overnight events, DST ambiguity controls, multi-device conflict resolution, automatic locking and more accessibility checks
- Hosted authentication, private HTTPS deployment, real backup recovery drill, physical installation test
- Physical iPhone push verification, hosted scheduling, native Shortcuts and authenticated remote MCP. No live provider credentials have been used.

Keep the local vault available until migration has been tested with a separate backup.

