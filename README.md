# REsq-mesh · TRIARCH

**A local emergency-response system connecting building observations, signed SOS records and a city response console.** Health and connectivity are the main themes. BreatheNet supplies environmental context; fan energy measurement is a secondary feature. TRIARCH is the repository and integration name.

The main workflow is **observe → raise SOS → review nearby resources → acknowledge → check the room → resolve → export evidence**. The default console opens City Command. Resource availability and vehicle dispatch are demonstrations unless a verified source is explicitly shown; an SOS does not contact emergency services.

## Start the integrated project

Install Python 3.11+ and Node 22.12+ with npm. From this repository root:

```sh
./scripts/start.sh
```

| Open | Purpose |
|---|---|
| [REsq-mesh Command](http://127.0.0.1:8000/) | Default device mode: City Command, room observations, response history, integrity and secondary energy evidence. Missing readings stay unavailable. |
| [Isolated simulation](http://127.0.0.1:8000/?mode=demo) | Named drills, simulated resources and a separate drill database. The presenter guide opens from the console. |
| [Room console](http://127.0.0.1:8000/?classic=1) | The earlier focused room UI, retained with its accessibility and energy improvements. |
| [Compact browser view](http://127.0.0.1:8000/kiosk) | Software view only. The physical 2.8-inch TFT driver and wiring remain pending. |

The gateway runs locally on UNO Q Linux or a laptop. It uses signed REST packets, SQLite, a local API and bundled browser assets. No MQTT broker is needed for this default path. The UNO Q already running over USB has an earlier deployment; pulling this repository does not update that board automatically.

## One architecture for the team

Read **[the consolidated integration and branch review](docs/INTEGRATION.md)** first. It records all incorporated branches, conflicts, fixes, checks and unfinished hardware work.

- **ESP32 A:** OLED, RC522, DHT11, flame, MQ135, LDR and red LED.
- **ESP32 B:** NEO-6 GPS, sound, ultrasonic, IR obstacle, PIR, MQ7, relay, ACS712 and the reported 12 V / 0.8 A fan.
- **UNO Q:** gateway, storage, node validation, network-feature calculation and eventual TFT interface.
- **NXP FRDM-MCXN236:** six-feature connectivity inference and heartbeat. A request/reply SRAM test passed; the trained int8 model is not available yet.

These are responsibilities, not new pin instructions. The [wiring review](docs/wiring/README.md) still governs electrical holds. MQ3 is not fitted; MQ7 is not a substitute for MQ3. No servo is required by the current hardware milestone. RFID taps do not establish a reliable occupancy census.

## Included MQTT transport lab

Claude's complete package is retained in **[resq-mesh/](resq-mesh/README.md)**. It demonstrates broker → building gateway → city console → acknowledgement with fixed simulator scenarios. It runs independently on ports 8200/8300, with its own databases. Its MQTT/HMAC format is **not interchangeable** with the integrated gateway's signed REST format.

Its historical FRDM safety-core and MQ3/servo assumptions are simulation fixtures, not the hardware plan. A measured-data adapter and durable replay recovery are needed before this package can replace the integrated hardware path. Keeping it runnable separately preserves the work without silently reassigning connected sensors.

## Checks

```sh
.venv/bin/python -m pip install -r backend/requirements-test.txt
PYTHONPATH=. .venv/bin/python -m pytest --import-mode=importlib -q backend/merge_engine/test_merge_engine.py tests
npm --prefix dashboard run lint
npm --prefix dashboard run build
node --test dashboard/tests/consoleState.test.mjs
make -C tests/nxp-connectivity test
# The additional MQTT suite needs Mosquitto on PATH:
PYTHONPATH=resq-mesh .venv/bin/python -m pytest --import-mode=importlib -q resq-mesh/tests
```

[Architecture](docs/ARCHITECTURE.md) · [Connectivity and NXP](docs/CONNECTIVITY.md) · [Sensor contract](docs/SENSOR_CONTRACT.md) · [90-second demo](docs/DEMO_90S.md) · [Team handoff](docs/HANDOFF.md) · [NXP evidence](docs/nxp-connectivity/INTEGRATION_REVIEW.md) · [ESP32 bench evidence](docs/ESP32_BENCH.md) · [Energy method](docs/ENERGY_EVIDENCE.md)

## Optional multilingual response layer

The Sarvam branch adds patient voice input, staff replies with speech synthesis, and translated printable incident reports for English, Kannada, Hindi, Tamil and Telugu. It is an optional response layer on the integrated console; SOS, acknowledgement, resolution, telemetry, ledger chaining and cached fixed phrases remain local when Sarvam is unavailable.

Enable it only with an explicit `.env` opt-in and fictional, non-clinical demo text:

```dotenv
SARVAM_API_KEY=your_sarvam_key_here
SARVAM_ALLOW_CLINICAL_DATA=true
```

The feature sends data only after the operator chooses the action. Room signing keys, tokens, raw vitals, incident IDs, timestamps and ledger hashes stay local. The detailed 60-second multilingual demo and privacy boundaries are documented in the Sarvam commits and the response UI; verify translations with staff before treating them as operational communication.



