# TRIARCH continuation brief

Copy this file into the next AI chat or ask the agent to read it first. The repository is [yashwan7/TRIARCH](https://github.com/yashwan7/TRIARCH). The original machine uses `/Users/yashwanth/Documents/TRIARCH`. Check the current checkout and its Git status before editing. REsq-mesh and Carbon-Mesh are upstream references. Keep new changes in TRIARCH.

## Current user direction

Build the software now. **Leave hardware for later.** When the owner resumes hardware, handle all firmware, setup, compilation and debugging in code. Give the owner clear connection steps and ask for board/module photos or markings where variants affect electrical safety. The owner wants to do only the physical connections. Never claim a board test from a simulation.

## What works

The local FastAPI service runs a five-view React dashboard and a touch kiosk. It combines BreatheNet room scoring and virtual controls, REsq incident handling and simulated resource dispatch, and Carbon-Mesh-compatible packet signing, savings estimates and internal credit receipts. It works offline after installation. A bundled street extract covers Koramangala, Bengaluru. The rule-based Copilot works without Ollama. If present, Ollama can select relevant sections. The gateway supplies every displayed number.

Start from the root with `./scripts/start.sh`. Use Python 3.11, Node 22.12+ and npm. Open [the dashboard](http://127.0.0.1:8000/) or [the kiosk](http://127.0.0.1:8000/kiosk). Stop an existing instance before restarting on the same port. Use one worker. After frontend edits rebuild with `cd dashboard && npm run build`. Restart the Python process after backend edits.

The default browser simulation writes to a separate SQLite file. It advances only while a client requests ticks. Device mode is available at [the device page](http://127.0.0.1:8000/?mode=live). Shared TRIARCH API routes select the drill database with `?demo=1`. Hardware ingestion always writes to the device database. Never silently substitute demo readings when hardware is missing.

## Files to read first

| Path from the repository root | Responsibility |
| --- | --- |
| README.md | Startup and a short judges' demo |
| docs/ARCHITECTURE.md | Runtime, schema, packet contract, math, safety decisions and limitations |
| docs/original-brief.txt | Historical requested scope. Later user instructions and implemented safety decisions take precedence |
| backend/merge_engine/service.py | FastAPI entry point, compatibility APIs, WebSocket and Vite hosting |
| backend/triarch_hub/routes.py | Ingest, batch, drills, controls, snapshot and integration routes |
| backend/triarch_hub/breathenet_engine.py | Score, sample freshness, hysteresis and escalation |
| backend/triarch_hub/incidents.py | Signed room SOS, badge actions and dispatch projection |
| backend/triarch_hub/database.py and security.py | SQLite transactions, chain and wire format |
| backend/triarch_hub/carbon.py and copilot.py | Savings, run comparison, wallet and constrained summaries |
| dashboard/src/App.jsx | Main navigation, room controls, drill mode, refresh and kiosk |
| dashboard/src/components/CityMap.jsx | Leaflet, local vector rendering, resource pins and matching |
| dashboard/src/components/Desks.jsx | Emergency, carbon, trust and Copilot views |
| tests/test_triarch.py | Executable examples for signed packets, WebSockets, badges, receipts and recovery |

## Acceptance checks

Install the optional test runtime with `.venv/bin/python -m pip install -r backend/requirements-test.txt`. Run these from the repository root.

```sh
PYTHONPATH=. .venv/bin/pytest --import-mode=importlib backend/merge_engine/test_merge_engine.py
PYTHONPATH=. .venv/bin/pytest --import-mode=importlib tests
(cd dashboard && npm ci --offline && npm run build)
```

The offline install assumes npm's cache is already populated. For a first install omit the offline flag. At handoff all 9 merge tests and all 70 tests in the tests directory passed, including 11 TRIARCH checks. The production build passed. Browser checks covered the smoke-to-SOS flow, badge matching, simulated dispatch, acknowledgement and reset, the reconnect and tamper demos, the WAN fallback and a demo credit receipt. The kiosk fit at 320×240 and 480×320 with touch targets at least 48 pixels tall.

For manual verification, open Run drill, select Smoke and confirm one open incident. Tap the fictional resident badge and assign a simulated unit. Select Normal. Tap the warden badge to acknowledge and again to reset. Check a demo receipt, flip the reversible tamper simulation on and off, then exercise the WAN and reconnect drills. Check the kiosk at 320×240 and 480×320. Confirm device mode still has no generated readings or credit balance.

## Design decisions to preserve

- No public deployment or real emergency messaging. The service is a local prototype without user authentication. Keep fake resource counts and dispatch visibly labelled. Use only fictional patient and badge data.
- Keep five primary views. Do not restore old showcase screens, vendor modals, unrelated lifestyle features or extra chatbots. Sound contributes only to scoring. Badges are for emergency context and acknowledgement.
- Virtual fan and shade movement demonstrates control behavior. Device commands can be held. Never automatically energize an ordinary fan, move a window or infer a safe room during suspected fire or gas. Use synthetic triggers for demonstrations. No real smoke, flame, gas or mains wiring is needed.
- Internal points and rupee amounts are illustrative. No CCTS issuance, sale, official conversion price or charity transfer occurs. The factor and baseline are model inputs. Derived mitigation time is a proxy.
- Preserve startup without cloud credentials. Do not commit databases, local keys, environment files, generated builds or identifiable records. The per-installation capsule key must survive restarts. If an open incident fails verification, restore its matching backup before continuing.

## Next software priorities

1. Add role-based access, authenticated commands with expiry, privacy controls and a retention policy before opening the service to a LAN. Restrict legacy demo endpoints in deployment.
2. Add a signed incident export with a printable timeline and an external checkpoint for ledger heads. Move repeated full verification off the ingest path before long runs. Benchmark on the target gateway.
3. Separate live and historical alarm handling during delayed batch replay. Persist a full multi-incident dispatch history, add facility feed freshness and replace sample resources only with authorized data.
4. For multiple rooms, key state, pairing, baselines, auth, incidents, balances and UI selection by building and room. Test isolation before adding more nodes.

## Future hardware milestone, only when requested

The intended topology is two classic ESP32 nodes posting to the UNO Q Linux gateway on a private LAN. Node 1 covers air, climate, flame, daylight, display, optional badge reader and a model shade. Node 2 covers VOC, acoustic amplitude, current, GPS, a panic input and a low-voltage demonstration fan. No sketches, radio bridge, flashing or physical validation are included in this software phase.

Start with board identification and a low-voltage bench plan. Confirm safe ADC levels, supplies, signal polarity, board variants and the exact display interface. Do not assume the proposed divider or a generic SPI display is compatible. Implement signed packets against the tests, persistent sequence allocation, synchronized clocks, a 200-packet buffer, retry handling and explicit feedback. Validate the full path using generated readings and disconnected outputs first. Test resets, stale commands, bad sensors, loss of gateway and recovery. Consider an optional radio bridge only after LAN behavior is verified. Preserve independent certified building protection throughout.
