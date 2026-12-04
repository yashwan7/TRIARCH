# TRIARCH architecture

## Current scope

One building, one room, two logical sensor nodes and one gateway. The laptop runs the complete software demonstration. The planned UNO Q Linux host would run the same gateway after separate board, power and display validation. Firmware, wiring, radios, physical controls and board deployment are deferred.

The five screens are City command, BreatheNet live, Emergency response, Carbon desk and Trust & ledger. A shared Copilot drawer and a separate small touch page use the same state. The simulation is the default so judges can use the full workflow without connected devices.

```mermaid
flowchart LR
    D[Browser drill clock] --> S[Signed sample generator]
    S --> I[Validate signature and sequence]
    N[Future ESP32 pair] -. LAN HTTP .-> I
    I --> R[Combine room readings]
    R --> C[Score and requested controls]
    C --> E[Incident and badge workflow]
    R --> W[Energy and credit calculations]
    E --> Q[REsq queue and simulated dispatch]
    I --> L[(SQLite WAL)]
    C --> L
    W --> L
    E --> L
    L --> A[FastAPI overview and WebSocket]
    Q --> A
    A --> U[React dashboard and kiosk]
    L --> F[Local factual summaries]
    F --> U
```

## Runtime and isolation

Run one Uvicorn worker. The existing REsq service owns FastAPI, the WebSocket client list, hospital and blood fixtures, patient merge state and the dispatch coordinator. TRIARCH mounts its router there. Vite builds the local bundle. FastAPI serves the same bundle at the root and kiosk paths and serves hashed assets under `/assets`. Development Vite proxies API and WebSocket traffic. No remote fonts, tiles or map API keys are needed.

| Context | Browser | API | Storage |
| --- | --- | --- | --- |
| Simulation | Default or `?mode=demo` | Shared TRIARCH endpoints use `?demo=1` | `backend/data/triarch-drill.db` |
| Devices | `?mode=live` | Default, including both ingest endpoints | `backend/data/triarch.db` |

The device API never accepts the simulator's keys. Simulation uses its own dispatch coordinator and queue. The inherited hospital, pharmacy and blood data are examples in both modes. A device SOS is also surfaced by a banner in the simulation dashboard. Use the device page to inspect it. The legacy patients and dispatch routes reflect the device side. Use the TRIARCH overview for drill incidents. Only the software simulator can actuate a virtual fan or shade during critical hazards.

The browser requests a snapshot every five seconds and refreshes on WebSocket events. The first demo tick creates 60 five-second sample pairs, giving the chart and wallet a short history. Later ticks advance synthetic time while the UI is open. Multiple tabs share a server throttle. Scenario changes advance several cycles immediately. Demo time may differ from wall time. A WAN drill disables model calls. A reconnect drill separately sends shuffled signed packets and a duplicate through the real batch processing function. Neither changes the operating system network.

The distinction matters during a demonstration. Removing external internet leaves local HTTP, the bundled map, rules and SQLite available. Losing the gateway itself freezes browser data. There is no browser-side replica or physical store-and-forward radio yet.

## Input contract

`GET /api/time` returns Unix seconds. `POST /api/ingest` accepts a JSON envelope with node, seq, ts, payload and sig. Use exact JSON number types when signing. For example, integer 26 and floating-point 26.0 serialize differently. A future sender can use integer sensor values where possible. The reference implementation is `backend/triarch_hub/security.py`. The following illustrates the envelope before signing.

```json
{
  "node": "node_breathe_1",
  "seq": 17,
  "ts": 1796200000,
  "payload": {
    "mq135": 225, "mq135_base": 185, "temp_c": 27,
    "rh_pct": 58, "flame": false, "ldr_pct": 68,
    "servo_actual": 90, "ready": true
  },
  "sig": "<lowercase HMAC-SHA256 hex>"
}
```

| Sender | Fields |
| --- | --- |
| Both | Positive increasing sequence per node, Unix capture time, optional ready, queue depth 0–200 and sos |
| Node 1 | Required mq135. Optional mq135_base, temp_c, rh_pct, flame, ldr_pct, servo_actual and uid |
| Node 2 | Required mq3. Optional mq3_base, sound_rms, sound_rms_base, current_a, voltage_v, dc, meter_ok, fan_actual, lat, lng and gps_fix |

Sign UTF-8 `node|seq|timestamp|payload` with the sender's own key. Encode a whole timestamp without a decimal point, otherwise use exactly three decimal places. Canonical payload JSON uses sorted keys, ASCII escaping, no whitespace and finite numbers. Configure device keys with TRIARCH_KEY_1 and TRIARCH_KEY_2. Blank keys disable device ingestion. Persist sequence numbers across future reboots. A 201 response contains the requested command, score, hazard and alarm state. A 401 records failed authentication without changing the room. A 409 rejects replays or regressing capture time. A 422 indicates invalid data. A 503 means a device key is missing.

`POST /api/ingest/batch` accepts up to 200 envelopes in an array or a packets wrapper. It orders each sender by sequence, merges those streams by capture time and returns per-packet outcomes. Do not discard a failed batch blindly. Distinguish already recorded sequences from clock errors. A delayed critical batch may open a historical incident. An operator must confirm current conditions.

A future controller must treat `cmd.hold` as an instruction to inhibit changes. A requested position or relay state proves nothing about the physical output. Only actual feedback belongs in servo_actual or fan_actual. The current protocol authenticates uploads only. Add authenticated commands, expiry and device-side interlocks before connecting any load.

## Room and incident rules

The score starts at 100. Subtract four capped penalties and clamp to zero. Excess means the positive difference from baseline. Manual calibration stores the current stable room readings. Sender baselines apply until overridden. Sensor warm-up, baseline sampling and electrical validation belong to the future device phase. The score is a prototype indicator. It cannot identify a chemical, establish a safe exposure level or replace certified alarms.

| Component | Penalty |
| --- | --- |
| Air | min(45, 45 × MQ135 excess / 400) |
| VOC | min(25, 25 × MQ3 excess / 350) |
| Temperature and humidity | min(15, 1.5 × max(0, abs(T − 25) − 4) + 0.4 × max(0, RH − 70)) |
| Sound | min(15, sound excess / 20), included in the score breakdown only |

A flame caps the score at 10 and takes priority. A raw score below 35, MQ135 excess above 600 or MQ3 excess above 500 indicates critical gas. A score below 70 otherwise means degraded air. A high individual gas reading can therefore raise an alarm even with a moderately high score. Missing, warming or stale data cannot produce a normal score. Fusion uses a 15-second window. Device readings expire after 20 seconds.

In automatic simulation, degraded or critical conditions request the fan and open shade. The fan releases after three good Node 2 cycles at or above 78. Normal daylight opens the shade at 60% and closes it below 30%. Intermediate light retains the prior position. Manual commands latch until automatic control resumes. Device mode holds changes during critical conditions, open incidents and incomplete data. The original brief gave conflicting fire ventilation policies. Real ventilation needs separate site-specific engineering and independent safety controls.

Two consecutive critical observations from the implicated sender within 12 seconds open a signed red SOS. A manual SOS or panic flag opens it immediately. Repeated triggers update one latched incident. Location uses supplied coordinates or the configured anchor. A room incident carries unknown vitals. REsq ranks using its severity and time sensitivity formula and the configured delay. Delay bands are up to half an hour, intermediate and at least 24 hours. The action card provides coordination reminders only. No emergency service is contacted.

The resident drill badge A001 carries fictional O+ information. A resident tap attaches to an open incident or remains eligible for two minutes before an SOS. The warden drill badge B002 acknowledges and records response time. A later tap clears the incident once critical readings have cleared. A badge group only filters sample inventory. Clinical compatibility requires independent confirmation. No attendance records are produced.

## Energy and internal points

Integrate once per valid Node 2 interval. Skip the first sample, invalid meters and gaps exceeding 15 seconds. Default AC load is 230 × amperes × 0.92 W. A DC sample uses supplied voltage × amperes. Energy is watts × seconds / 3,600,000 kWh. The configured baseline is 120 W until a measured baseline run is completed. The measured baseline is time weighted. Baseline runs earn no points. Negative interval savings are clipped to zero, so the displayed positive savings estimate can overstate net savings.

The project factor is 0.716 kg CO₂e per saved kWh. It is an illustrative input from the brief. The model awards 10 internal points per kg, values each at a nominal ₹10, and allocates 70% to the building and 30% to the resilience fund. A transaction spends only the remaining building share, checks integrity and records a receipt atomically. There is no brokerage, external payment, registry, certified offset or fund transfer. Revalidate the factor, accounting boundaries and methodology before any impact claim.

Derived mitigation hours count improving score intervals that began below 70 with reported mitigation active in automatic mode. Multiply seconds by the configured occupancy, default four, and divide by 3600. This proxy establishes neither causality nor actual exposure avoided.

## Storage, integrity and privacy

SQLite uses WAL, NORMAL synchronous mode, foreign keys and serialized writes. The state row stores the current room, incident and policy counters. Telemetry snapshots, emissions, runs, factors, badges, badge actions, device counters, Copilot answers and credit receipts are stored separately. The readings table is the common append log. Events are a view over non-sample rows. The active room SOS and selected demo assignment are restored after restart. Legacy non-room patient state and general dispatch fixtures remain process-local.

Each record hashes `previous:node:seq:timestamp:canonical_payload:signature` using SHA-256, a three-decimal timestamp and a 64-zero genesis. Verification walks the chain, compares a local tip and cross-checks wallet rows against receipts. The tamper button changes a signature bit only in the verifier's in-memory copy until toggled off. Signature counts reflect checks at ingestion. They are distinct from chain consistency. The hash does not cover every database column or derived table. A privileged writer could rewrite the database and tip. For stronger evidence, anchor periodic signed heads on separate storage. Full scans scale with history, so benchmark and replace per-refresh scans before long deployments.

SOS capsules retain the REsq canonical format excluding signature and verification status. The gateway generates a private installation key in `.triarch/capsule.key` unless TRIARCH_CAPSULE_KEY is set. Existing trusted integrations must use the same configured key. Back up that key separately and use SQLite's backup facility for a consistent database snapshot. Losing the key prevents verification of prior signed incidents.

This is an unauthenticated local demonstration. Use fictional data. The API and WebSocket expose operational state and badge information. Identifiers and incident details can persist in the local database. Keep it on loopback until authentication, authorization, transport protection, retention and access policies are implemented. The inherited compatibility endpoints remain available. Background legacy demo generators are disabled unless TRIARCH_LEGACY_DEMO=1.

## API and extension points

| Area | Routes under /api |
| --- | --- |
| Snapshot | GET overview, time, devices, breathenet/status |
| Room | POST ingest, ingest/batch, breathenet/control, breathenet/calibrate, breathenet/sos, breathenet/rfid-scan |
| Drills | POST demo/tick, demo/reconnect, breathenet/simulate-hazard, resilience/toggle |
| Response | POST response/assign, response/delay. Existing patients, capsule, triage, hospital-capacity, bloodbank and dispatch endpoints remain |
| Demo incident reports | GET response/incidents?demo=1 and response/incidents/{id}/report?demo=1 |
| Energy | GET carbon/summary, carbon/wallet, runs/compare. POST carbon/sale, runs/start, runs/stop |
| Audit | GET ledger/records, ledger/verify. POST ledger/tamper_demo |
| Copilot | POST copilot/ask with question and optional ALL, AIR, EMERGENCY or CARBON |

WebSocket messages use type and payload. Existing INIT_STATE and legacy events coexist with TELEMETRY_TICK, BREATHENET_ALERT, SOS_TRIGGERED, CARBON_UPDATE and LEDGER_UPDATE. The browser refetches its selected database on updates. The optional local Ollama model selects relevant sections from an allowlist. All displayed facts and numbers are rendered deterministically from gateway state. Model failure, invalid output or WAN drill mode selects the local fallback. No model controls alarms, dispatch or accounting.

### Demo incident report version 1

The list returns an array of incident summaries ordered by `opened_at`, newest first. The report returns `schema_version`, `incident`, `timeline` and `integrity`. A summary contains `id`, `status` (`open`, `acknowledged` or `resolved`), `opened_at`, `closed_at` and `category`. An open or acknowledged incident has a null `closed_at`. The category reflects the opening flag and stays fixed. The gateway records an opening, simulated unit assignment, acknowledgement and resolution once per SOS. The timeline contains `timestamp`, `kind` and a fixed `label` for each recorded event, in chronological order. Timestamps use UTC in `YYYY-MM-DDTHH:MM:SSZ` format.

The report keeps the incident ID across resets and restarts. On upgrade the gateway restores a previously open drill from the stored state and matching signed ledger record. Its timeline includes the available opening and acknowledgement timestamps. Reports for older drills already closed before the archive was installed are unavailable. New reports exclude badge identifiers, clinical fields and other personal information.

At export time the gateway checks the stored SOS capsule and the local ledger. The report records `capsule_signature_valid`, `ledger_status` (`verified`, `mismatch` or `unavailable`) and `ledger_head_hash`. These describe the gateway checks at export time. The filename is `triarch-incident-{id}.json`. Unknown IDs and requests outside demo mode return 404.
