# TRIARCH hospital architecture

**Scope** · One model hospital room, one active incident, one local record. A ward operator handles the interruption. Facilities staff investigate environmental context and the energy used by a nonclinical demonstration fan. Room A is the configured demonstration location. There is no patient census.

## Design lineage

REsq-mesh contributes the signed capsule and incident coordination code. ResiLink Grid informs the local rules and staff handoff design. BreatheNet supplies room sensing. Carbon-Mesh informs record integrity and measurement history. The public workflow combines those ideas around one question. **Has someone responded to the room alert, and what evidence can the next shift inspect?** [Sources](SOURCES.md)

## Runtime and proposed hardware

Solid edges describe the running software. Dashed edges show planned physical paths or optional inputs. See the [wiring review](wiring/README.md) for the conditional terminal schedule.

```mermaid
flowchart LR
  A[ESP32 A · room] -. signed local Wi-Fi .-> I
  B[ESP32 B · corridor and fan] -. signed local Wi-Fi .-> I
  N[NXP FRDM-MCXN236] -. USB VCOM via powered hub .-> M[Optional heartbeat reader]
  subgraph Gateway[Python gateway · laptop now or UNO Q Linux]
    I[Validate node and sample] --> R[Room rules]
    R --> S[One active SOS]
    I --> E[Validated DC intervals]
    S --> D[(SQLite history)]
    E --> D
    D --> V[Station and report API]
    M --> H[Continuity API]
  end
  V --> U[Ward overview · Response · Energy]
  H --> U
  V -. proposed Bridge .-> T[UNO Q STM32 and SPI touch panel]
  X[Explicit simulation] --> Y[Same rules with separate drill database]
  Y --> U
```

| Owner | Inputs and purpose | Evidence boundary |
|---|---|---|
| ESP32 A, node_breathe_1 | MQ135 trend, DHT11 temperature and humidity, flame input, LDR, RC522 staff badge. OLED, indicators and SG90 model shade are planned. | Raw counts have no pollutant units. A badge event records a local action. |
| ESP32 B, node_breathe_2 | Relative sound, manual button, GPS, PIR motion, IR obstacle, ultrasonic distance, water probe, planter moisture. Monitor model fan current. Relay and fan are reserved. | Motion and distance are inspection cues. No identity, occupancy count, speech recording or fall inference. Soil stays in maintenance details. |
| Experimental MQ7 on B | Reserved raw channel only. Keep disconnected until heater and interface checks pass. | The owner has two MQ sensors in total. MQ3 exists only for compatibility with older packets and drills. |
| UNO Q | Linux owns time, storage, rules and browser assets. STM32 panel interface is proposed. | The new console needs a separate board deployment. The browser kiosk works independently. |
| FRDM-MCXN236 | Optional serial progress counter. | A progressing sender proves only that the reader recently observed advancing frames. [Continuity](CONTINUITY.md) |

A private LAN with a working access point is the planned transport. WAN loss, loss of that LAN and gateway power loss are distinct tests. The ESP-01 and optional radios are spares. The running laptop server binds to loopback. Before shared access, provide operator authentication, transport protection and a restricted local deployment. Never use real patient data.

## Data path and missing evidence

1. One FastAPI worker serves the React build and API. Device mode is the default. The browser uses `?mode=demo` to request `?demo=1` explicitly. Hardware and simulation use separate SQLite files. The simulation advances through local drill ticks. Its outage switch is a rehearsal flag. A device SOS can still surface while the drill is open.
2. Sync node clocks against `GET /api/time`. Send `node, seq, ts, payload, sig` to `POST /api/ingest` or a packets array to `/api/ingest/batch`. Time is Unix seconds. Persist monotonically increasing per-node sequence numbers across restarts. Use the canonical HMAC implementation in backend/triarch_hub/security.py and separate locally provisioned TRIARCH_KEY_1 and TRIARCH_KEY_2. Never commit keys. The gateway rejects invalid signatures, repeats, older timestamps and invalid fields. A successful upload differs from a fresh reading.
3. `GET /api/station` projects whitelisted fields. Device samples outside a 20-second window lose their displayed values. Warming, stale, missing, false and measured zero remain distinct. GPS appears only with an explicit fix and coordinate pair. A missing value displays a dash. Legacy location anchors, sample dispatch resources and illustrative carbon calculations belong to engineering tools.
4. The relative room index requires a ready pair within 15 seconds, climate and flame inputs, MQ135 and sound with references. Supply references in signed packets or record a reference through `POST /api/breathenet/calibrate` after personally establishing stable conditions. Recheck with the next complete pair. The deductions and prototype thresholds live in breathenet_engine.py. This index has no clinical interpretation. Show the individual evidence. Keep the SOS path usable even with an incomplete index.
5. The console polls the station and refreshes on WebSocket updates. On gateway loss it labels retained values as a snapshot and pauses writes. A completely unavailable gateway cannot accept new actions. The optional NXP status request is independent. Physical command replies carry hold. A proposed action and observed actuator feedback are distinct.
6. SQLite schema v3 stores state, node high-water marks, an append-only hash chain, incident archive, measurement runs and validated DC intervals. Back up the database and matching signing material together using a consistent SQLite backup. Preserve existing records on migration. Previously discarded closed history cannot be reconstructed. Local integrity checks depend on the trusted gateway and its keys.

## Response contract

All paths below start with /api. Apply the same source selector to every request in a workflow. Use a named incident ID for transitions so a late action cannot clear a replacement incident.

| Method and path | Meaning |
|---|---|
| POST /breathenet/sos | Open or update the local SOS. A signed button press can also trigger it. Repeated qualifying environmental observations can open an alert. |
| GET /response/incidents | Newest first. Each summary has id, status, opened_at, closed_at and category. |
| POST /response/incidents/{id}/acknowledge | Record staff acknowledgement. The alert stays active. |
| POST /response/incidents/{id}/resolve | Send `{"checked":true}` after a room check. Requires acknowledgement. Critical observations block resolution. Environmental incidents also require fresh noncritical room evidence. |
| GET /response/incidents/{id}/report | Return schema version 1 or 404 for an unknown ID. Download as triarch-incident-{id}.json. |

The opaque SOS ID persists across restart. Status moves from open to acknowledged to resolved. The opening category stays fixed. UTC report times use second precision and a trailing Z. Timeline entries contain timestamp, kind and label. Only actual events appear, once each, in chronological order. Optional assignment belongs to the legacy drill. Integrity reports the stored capsule signature check and current ledger check at export. Share the filtered report only. Raw compatibility endpoints and the local database can contain additional fields. No external service is contacted by an SOS.

## Energy and engineering boundaries

The Energy page reads validated intervals through the station. A difference is conditional on comparable operating periods. [Calculation and worked example](ENERGY_EVIDENCE.md)

The next demo milestone adds inspectable ESP-to-gateway link measurements and an NXP connectivity inference result, with focused TFT pages. [Screen layout, serial responsibility and model evidence plan](DEMO_PLAN.md)

The historical map, illustrative dispatch, Copilot and wallet remain accessible in the [engineering simulation](http://127.0.0.1:8000/?mode=demo&tools=1). Use the hospital views for demonstrations. Follow [handoff and release checks](HANDOFF.md) before device integration.
