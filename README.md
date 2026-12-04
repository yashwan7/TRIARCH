# TRIARCH · Hospital room response

When someone raises an SOS, ward staff can see the room, acknowledge the alert and save a timeline on the local gateway. Facilities staff can compare the energy used by a single model fan. **Health** is the primary theme. Energy measurement supports the same room.

## Run the console

Install Python 3.11 and Node 22.12+ with npm. The first setup downloads dependencies. From the repository root run

```sh
./scripts/start.sh
```

| Open | What to try |
|---|---|
| [TRIARCH Command](http://127.0.0.1:8000/?mode=demo) | City map with hospitals, pharmacies, blood banks and ambulances, plus BreatheNet, Response, Carbon, Ledger and Copilot. See the [console guide](docs/COMMAND_CONSOLE.md). |
| [Ward overview](http://127.0.0.1:8000/?classic=1) | Device mode opens by default. Missing measurements display a dash. Select All sensors for the complete inventory. |
| [Simulation](http://127.0.0.1:8000/?classic=1&mode=demo) | Run a labelled drill without hardware. Raise SOS, acknowledge it, confirm a room check, then export the JSON report from Response. |
| [Energy](http://127.0.0.1:8000/?classic=1&mode=demo#energy) | Expand the simulated fan comparison. Inspect both period IDs, measured coverage and the signed difference. |
| [Compact display](http://127.0.0.1:8000/kiosk) | Browser layout for a small screen. The physical touch panel still needs electrical validation and a driver. |

The browser assets, rules and SQLite history run locally after setup. Keep this unauthenticated prototype on loopback. Use fictional drills. Clinical care, certified alarms and real emergency dispatch remain outside the prototype. Physical controls are held.

## Project guide

- [Five-minute demonstration](docs/HACKBITES_FOCUS.md), [connectivity model and TFT plan](docs/DEMO_PLAN.md) and [architecture](docs/ARCHITECTURE.md)
- [Integration handoff](docs/HANDOFF.md) and [team assignments](docs/WORK_SPLIT.md)
- [Wiring review R0.4](docs/wiring/README.md) and [printable diagrams](output/pdf/TRIARCH-wiring-review.pdf). Pending checks are marked HOLD.
- [UNO Q and NXP bench history](docs/BRAIN_BRINGUP.md), [heartbeat monitor](docs/CONTINUITY.md) and [ESP32 USB bench history](docs/ESP32_BENCH.md)
- [Sources](docs/SOURCES.md) and [original proposal](docs/original-brief.txt)

## Verify a checkout

After initial setup run the following commands. The test requirements include dependencies for the inherited model tests.

```sh
.venv/bin/python -m pip install -r backend/requirements-test.txt
PYTHONPATH=. .venv/bin/python -m pytest --import-mode=importlib -q backend/merge_engine/test_merge_engine.py tests
npm --prefix dashboard run lint
npm --prefix dashboard run build
node --test dashboard/tests/consoleState.test.mjs
make -C tests/nxp-connectivity test
```

For frontend development run the gateway and use `npm --prefix dashboard run dev` in another terminal. The gateway serves the production build. See the [browser checks](docs/CONSOLE_QA.md).
