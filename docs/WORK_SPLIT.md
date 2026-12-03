# TRIARCH progress and parallel work plan

## Start here

TRIARCH has a working software simulation for one building and one room. The laptop runs the gateway, dashboard and kiosk. The electrical and radio phase is deferred at the owner's request. Start the demo with `./scripts/start.sh` and open the [local dashboard](http://127.0.0.1:8000/) or [touch kiosk](http://127.0.0.1:8000/kiosk).

The tested code checkpoint is `6ec9ebf` on the local branch `codex/triarch-software`. Open that checkout in a tool with local repository access. For a collaborator on a different machine, share the checkpoint through your repository workflow or send the Git bundle described below. Send this plan alongside the source.

## How far along are we?

**About 90% of the software demo and about 60–65% of the original software-plus-hardware prototype.** These are estimates of delivered scope. Each area has a different weight. The estimates say little about calendar time or readiness for use in an occupied building.

| Work area | Weight in the prototype | Estimated completion | Evidence and remaining work |
| --- | ---: | ---: | --- |
| Core application and demo flows | 40% | 95% | Five views, kiosk, simulated room, SOS, dispatch, wallet and Copilot run end to end. A downloadable incident timeline and archive are next. |
| Offline behavior and data integrity | 15% | 80% | Local map and assets, SQLite, signed ingestion, replay handling, stored state and deterministic Copilot fallback. Still need a repeatable WAN-off rehearsal and better handling of historical alarms on delayed replay. |
| Testing, setup and handoff | 15% | 85% | Launcher and architecture notes are ready. 79 tests and the production build passed. Main browser flows and both kiosk layout sizes were checked. An unfamiliar teammate should rehearse from a fresh checkout. |
| Physical prototype | 30% | 0% implemented | The packet contract and intended topology are documented. Firmware, wiring, board deployment, radio bridge and bench tests are ahead. |

The weighted estimate is roughly 63% overall. The three software rows together are roughly 90%. Any proposed field deployment has separate work for access control, operating procedures and physical safety validation.

## Work completed

| Area | Working today |
| --- | --- |
| Gateway | FastAPI serves the React dashboard, local assets, API and WebSocket updates. A launcher starts the entire local demo. |
| BreatheNet | Generated smoke and poor-air drills drive room scoring, freshness checks, virtual fan and shade behavior, and manual or automatic SOS. |
| REsq response | A signed room SOS reaches a simulated response queue. Fictional badges support sample blood group matching, warden acknowledgement and reset. An operator can assign a simulated ambulance and adjust the estimated delay. |
| Carbon desk | Simulated power and baseline comparison generate estimated savings and internal credits. Simulated sales or retirement generate hashed receipts. |
| Offline and audit | A bundled Bengaluru map, local SQLite, signed packets, ledger verification, a reversible tamper drill and a deterministic Copilot fallback. The reconnect drill accepted eight packets and rejected one duplicate. |
| UI and docs | Five views and a touch kiosk checked at 320×240 and 480×320. Architecture, wire format, startup guide and an AI handoff are in the repository. |

The current demo uses sample hospital, pharmacy and blood inventory. Dispatch and credits are simulations. The browser depends on the local gateway. The WAN toggle exercises the software fallback. An independent test with internet disconnected while the local gateway stays up is still on the checklist.

## Next milestone

One person should be able to demonstrate **smoke → SOS → assign a simulated unit → acknowledge → recover → close → download report**, using only a laptop. The report should include what happened, when it happened, and the outcome of the ledger check. Pick a single integration owner to land the changes and run that exact workflow on the merged branch.

### Ownership

| Owner | Work | Files owned | Deliverable |
| --- | --- | --- | --- |
| Codex | Preserve and export incident history | `backend/triarch_hub/`, `tests/test_triarch.py`, the report API section of `docs/ARCHITECTURE.md` | A resolved incident can be listed and exported after restart. |
| Cursor | Add incident history and report download to Emergency response | `dashboard/src/` | The operator can find a closed drill, read its timeline and download its report. |
| Claude or a friend | Reproduce setup, rehearse offline and report issues | QA notes and a demo runbook in `docs/` | A pass/fail matrix with reproduction steps and a short walkthrough another person can follow. |

Codex and Cursor agree on the report contract first. Cursor can develop against a fictional fixture while Codex builds the endpoint. Claude can start with the current demo now and repeat the acceptance run on the merged branch. Keep role-based access, multi-room support and hardware in their own milestones.

### Report contract to share before implementation

This is the proposed next API, with paths under `/api`. It does not exist at the checkpoint.

- `GET /api/response/incidents?demo=1` lists recent drill incidents. Each item includes `id`, `status` (`open`, `acknowledged` or `resolved`), `opened_at`, `closed_at` (nullable), and `category`. Order newest first.
- `GET /api/response/incidents/{id}/report?demo=1` returns JSON with `schema_version`, `incident` (same summary shape), `timeline`, and `integrity`. Timeline items include `timestamp`, `kind` and `label`. Order oldest first. Use UTC ISO 8601 timestamps in both endpoints.
- Capture `opened`, `unit_assigned`, `acknowledged` and `resolved` from actual state transitions. Persist each once. Existing records with incomplete history may show only the events available.
- `integrity` has `capsule_signature_valid`, `ledger_status` (`verified`, `mismatch` or `unavailable`), and `ledger_head_hash` (nullable). Show the result as the gateway's audit at export time. Scope this version to demo reports and exclude badge UIDs, personal IDs, clinical data and secrets. Report lookups for unknown IDs return 404.
- Example fixture for Cursor below. Codex and Cursor should update the same contract if a field changes.

```json
{
  "schema_version": 1,
  "incident": {
    "id": "SOS-example",
    "status": "resolved",
    "opened_at": "2026-12-03T09:00:00Z",
    "closed_at": "2026-12-03T09:02:00Z",
    "category": "smoke"
  },
  "timeline": [
    {"timestamp": "2026-12-03T09:00:00Z", "kind": "opened", "label": "Smoke SOS opened"},
    {"timestamp": "2026-12-03T09:00:30Z", "kind": "unit_assigned", "label": "Demo ambulance assigned"},
    {"timestamp": "2026-12-03T09:01:00Z", "kind": "acknowledged", "label": "Warden acknowledged"},
    {"timestamp": "2026-12-03T09:02:00Z", "kind": "resolved", "label": "Alarm cleared"}
  ],
  "integrity": {
    "capsule_signature_valid": true,
    "ledger_status": "verified",
    "ledger_head_hash": null
  }
}
```

### Copy this to Codex

> Implement the demo incident archive and report API in TRIARCH from commit 6ec9ebf. Read docs/HANDOFF.md and the Report contract section of docs/WORK_SPLIT.md first. Own backend/triarch_hub, backend tests and the report API documentation. Reuse existing incident transitions, SQLite transactions and verification logic. Persist a stable incident ID and timeline as events happen, preserve the existing active incident flow, and let operators retrieve a resolved drill after a gateway restart. Cover repeated SOS/acknowledgement actions, unknown IDs, old databases, restart persistence and drill/device isolation. Return the documented JSON and a sanitized timeline. Report the existing SOS capsule verification and local ledger check accurately. Send Cursor the final contract and a sample response. Work on a separate branch and hand back the commit, tests and known limitations.

### Copy this to Cursor

> Implement the Emergency response incident history and download UI in TRIARCH from commit 6ec9ebf. Read docs/HANDOFF.md and the Report contract section of docs/WORK_SPLIT.md first. Edit dashboard/src only. Start with a fictional fixture that matches the contract while Codex builds the API. List open and resolved drills, show the selected timeline, and download the gateway report as a JSON file. Reuse the current UI style and preserve the existing SOS flow. Provide empty, loading, missing-report and ledger mismatch states. Keep simulation labels and use local assets. Build the frontend, check desktop and phone layouts, and verify a closed drill against Codex's actual endpoint once it is available. Hand back a separate commit and a short verification note.

### Copy this to Claude or give this to a friend

> Verify TRIARCH as a first-time demo operator. Read README.md, docs/HANDOFF.md and docs/WORK_SPLIT.md. Start from commit 6ec9ebf and follow the startup guide. Record the observed results for the five views, both kiosk sizes, smoke/SOS/assign/acknowledge/recover/reset, WAN fallback, packet replay, tamper restore, and a demo credit receipt. Where you control the machine, test after disconnecting external internet while keeping the local gateway running. Distinguish this from the WAN toggle. Rehearse a three-minute demo and write setup time, blockers, exact reproduction steps, expected vs. actual behavior, and a pass/fail/not-run checklist. Use fictional data. Recheck the incident report flow on the merged software build. If you can only read the files, do a documentation review and mark execution checks as not run. Make any documentation changes on your own branch.

## Handoff and merge

1. Start each contributor from `6ec9ebf` in a separate Git branch and a separate worktree or clone. Suggested branch names are `codex/incident-report-api`, `cursor/incident-report-ui` and `qa/demo-rehearsal`. Avoid pointing two editors with code agents at the same writable directory.
2. Feed the exact contract and sample JSON to Codex and Cursor. Claude can start the baseline checks while both implement.
3. Ask each contributor for the commit hash, changed files, checks run and remaining issues. Merge backend first, frontend second, then the QA notes. Keep one integration owner.
4. From the merged checkout, rerun the backend tests and dashboard build. Then run the full drill and open its downloaded JSON. Check that the report is still available after a restart and that the visible status agrees with the file. If one contributor ran a local gateway, stop it before launching another instance on port 8000.

If a teammate needs the source on another machine and the branch is still local, a bundle carries the committed checkpoint. Run this from the TRIARCH repository.

```sh
git bundle create triarch-software.bundle codex/triarch-software
git bundle verify triarch-software.bundle
```

After receiving the bundle, the teammate can run the following. Send this work plan separately if it is outside the checkpoint.

```sh
git clone --branch codex/triarch-software triarch-software.bundle TRIARCH
```

Share the committed source and plan. Keep `.env`, SQLite files, capsule keys, `.venv` and `node_modules` local.

## After this milestone

First rehearse the integrated demo with another person. Then prioritize access controls before any LAN deployment. Once the owner resumes hardware, identify the exact ESP32 and UNO Q variants, connect one low-voltage node to the packet contract with outputs disconnected, prove signed delivery and reconnect, and add the second node and kiosk. Add a radio bridge after the LAN path is stable.
