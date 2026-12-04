# TRIARCH

An offline-first building safety and response prototype for hostels, classrooms and clinics. One local gateway connects room air monitoring, emergency coordination and an energy savings ledger.

**Start with the simulation.** It runs on a laptop without sensors, an internet connection at runtime, map keys or an AI model. The first installation needs internet. Hardware is deferred.

## Run locally

Use Python 3.11 and Node 22.12+ with npm. From the repository root run

```sh
./scripts/start.sh
```

Open the [dashboard](http://127.0.0.1:8000/), [touch kiosk](http://127.0.0.1:8000/kiosk), [device view](http://127.0.0.1:8000/?mode=live) or [interactive API reference](http://127.0.0.1:8000/docs). The dashboard and kiosk use only local assets. The optional Swagger documentation UI may need internet. The raw schema is available locally at [openapi.json](http://127.0.0.1:8000/openapi.json).

The launcher installs missing dependencies, builds the React app and starts one FastAPI worker on loopback. Stop it with Ctrl+C. For dashboard development, leave the gateway running and run `cd dashboard && npm run dev` in another terminal.

## Show the project in three minutes

1. Open **City command**. Pan the bundled Bengaluru street map and select a resource. The Simulation badge identifies generated readings. Clicking it switches to the separate device database.
2. In **BreatheNet live**, open **Run drill** and select **Poor air**, then **Smoke**. Watch the score, simulated fan, shade and SOS. Use **Recovery** and **Normal** to see the score recover. The incident stays open.
3. In **Emergency response**, tap the demo resident badge. Inspect group-filtered sample units, assign a simulated ambulance and change the estimated delay. Acknowledge as warden, then tap again after clearing the hazard to reset.
4. In **Trust & ledger**, simulate WAN loss. Ask Copilot for a room summary. Replay buffered samples to see eight accepted and one duplicate rejected. Verify the chain, simulate a one-bit change, verify the mismatch and end the tamper demo.
5. In **Carbon desk**, record a small demo sale or retirement within the building balance. Inspect the receipt hash. The 70/30 split, rupee price and emission factor are illustrative assumptions.

No emergency service is contacted. Inventory, dispatch and travel times are simulated. This prototype is unsuitable for life safety, clinical decisions, financial settlement or issuing carbon certificates. Use fictional identities. Keep the unauthenticated gateway on localhost.

## Continue development

- [Architecture and API contracts](docs/ARCHITECTURE.md) explains data flow, calculations, persistence, safety limits and integration decisions.
- [AI handoff](docs/HANDOFF.md) is a standalone continuation prompt with a file map, test commands, open work and acceptance checks.
- [Sources and map licensing](docs/SOURCES.md) records the upstream projects and map provenance.
- [Original proposal](docs/original-brief.txt) preserves the initial scope for reference.
- [UNO Q and NXP bring-up](docs/BRAIN_BRINGUP.md) documents the gateway deployment and the first microcontroller bench check.

## Verify

```sh
.venv/bin/python -m pip install -r backend/requirements-test.txt
PYTHONPATH=. .venv/bin/pytest --import-mode=importlib backend/merge_engine/test_merge_engine.py
PYTHONPATH=. .venv/bin/pytest --import-mode=importlib tests
(cd dashboard && npm ci && npm run build)
```

The optional LiteRT dependency is required for the inherited TinyML tests. Normal TRIARCH operation does not require a TinyML runtime.
