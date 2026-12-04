# Continue TRIARCH

Start on the hospital integration branch. Read [architecture](ARCHITECTURE.md), [demo](HACKBITES_FOCUS.md) and [wiring holds](wiring/README.md). The product is a single-room hospital response prototype with measured model-load energy as supporting evidence. The owner connects hardware after validation. Keep firmware changes on hold pending the electrical review.

## Where to work

| Concern | Source |
|---|---|
| Console, dialog, responsive layout | dashboard/src/App.jsx, station.css and room.svg |
| Optional historical tools | dashboard/src/Engineering.jsx and components |
| API registration and asset serving | backend/merge_engine/service.py |
| Signed device uploads, simulation, operator actions | backend/triarch_hub/routes.py |
| Room rules, projection and evidence | breathenet_engine.py, station.py, carbon.py |
| SOS lifecycle, v1 export and SQLite | incidents.py, incident_archive.py, database.py |
| Optional NXP observer | continuity.py and [monitor guide](CONTINUITY.md) |
| Hardware allocations | docs/wiring/allocation.csv, connections.csv and inventory.csv |

## Integration order

1. Fetch origin and inspect incoming commits against the hospital branch. The [three original assignments](WORK_SPLIT.md) define interfaces. Check the current implementation before assigning more work. Preserve independently authored improvements and rerun regression checks after merging.
2. Follow the README setup and [console checks](CONSOLE_QA.md). Run one gateway worker. Use disposable databases for drills and tests. Keep keys, SQLite files, board backups and local logs private.
3. Validate UNO Q plus FRDM over the intended powered hub first. Record evidence of live progress, loss and recovery. A serial bench check alone cannot establish field continuity.
4. Clear the electrical holds in the wiring review. Verify each ESP board's printed labels, component voltage and polarity, ADC scaling, meter sensitivity, MQ7 heater interface, panel power and driver, and the supply budget. Finalize the pin table before firmware. Bring up inputs individually and compare raw measurements with a reference.
5. Validate network access controls before LAN exposure. Test WAN removal separately from access point loss. Verify restart with an active SOS, duplicate rejection, elapsed times, missing inputs and operator recovery on the target board.
6. Collect a repeatable fan baseline and comparison only on the isolated model circuit. Record uncertainty. Keep medical equipment outside this project.

The current release is a local software demonstration. Physical sensor data, panel operation, automatic control, deployed access control and hospital outcomes require separate evidence. Keep the three top-level views and show optional details on demand.
