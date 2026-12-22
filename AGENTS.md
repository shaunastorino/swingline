# Swingline development team

When the user asks for the development team, use the relevant subagents in parallel for independent tasks. If the user requests the full team, use all four.

- `vision` — Track the club, ball and body, and check impact timing.
- `biomechanics` — Evaluate swing measurements, fault checks and practice advice.
- `frontend` — Design and verify Swingline’s desktop and mobile interface.
- `qa` — Independently review changes and test for regressions.

The lead assigns non-overlapping files, integrates changes and handles publishing when authorized. Keep reviews read-only unless implementation is assigned. Preserve local video processing. Run `node --test` for code changes and verify affected browser interactions separately.
