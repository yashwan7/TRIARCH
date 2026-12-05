# REsq-mesh

**Offline-first emergency mesh (Health + Connectivity).** Sensors in a building detect toxic air, fire, electrical overload or distress, act locally in under a second, and send a **signed GPS SOS** to a city control room that picks the right hospital, blood bank and responders, **with zero internet**.

```
FRDM (safety reflex) ──UART── ESP32 #1 (room) ─┐
                               ESP32 #2 (power, RFID, GPS) ─┤ MQTT over local Wi-Fi
                                                             ▼
                              Arduino UNO Q: Mosquitto + gateway dashboard (:8000)
                                                             │ resq/city/sos ↑ ack ↓
                                                             ▼
                              Laptop: REsq-mesh city console (:8100) + Ollama
```

Interface details for firmware: **[CONTRACT.md](CONTRACT.md)** (frozen).

## What's in here

| Path | What it is |
| --- | --- |
| `resq/gateway/` | Building gateway (runs on the UNO Q): MQTT intake, SQLite log, SOS verification, internet check, live dashboard `/` and 320×240 view `/mini` |
| `resq/city/` | City console (laptop): HMAC + replay checks, rule-based triage (hospital, blood bank, responders), resource reservation, ack back to the building, Ollama briefing with rule fallback, Leaflet map |
| `resq/sim.py` | Full hardware simulator: same topics, JSON and signing as the real boards. Demo with zero hardware |
| `resq/score.py`, `resq/security.py` | Reference health score, escalation, HMAC and replay logic (the firmware copies these) |
| `tools/download_tiles.py` | Caches map tiles once, for an offline map |
| `tests/` | 21 unit tests + end-to-end test (real broker, both servers, simulator) |
| `team_prompts/` | Antigravity prompts for the three teammates |

## Run everything on one laptop (5 minutes)

```bash
python3 -m venv .venv && source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
# install Mosquitto: Ubuntu/Debian `sudo apt install mosquitto` · Windows/Mac: mosquitto.org/download
mosquitto -c mosquitto.conf -v          # terminal 1
python -m resq.gateway                  # terminal 2 -> http://localhost:8000
python -m resq.city                     # terminal 3 -> http://localhost:8100
python -m resq.sim                      # terminal 4 -> type i, i, i, then f (fire)
```
Simulator keys: `n` normal · `g` gas · `f` fire · `o` overload · `d` distress · `i`/`x` person in/out · `r` warden reset · `forge` (bad signature) · `replay` (wait 30 s after an ack, then resend the old packet) · `q` quit.
Automatic run: `python -m resq.sim --script demo`. Self-test: `python -m resq.sim --script quick` (prints PASS).

Run tests: `python -m pytest -q` (the end-to-end test needs `mosquitto` on PATH).

## Real deployment (hackathon setup)

**Network:** a phone hotspot or router with **mobile data OFF**. Give the UNO Q the fixed IP `192.168.4.10` (DHCP reservation on the router, or a static IP on the UNO Q).

**UNO Q (Debian Linux side):**
```bash
sudo apt update && sudo apt install -y mosquitto python3-venv
git clone <your-repo> && cd resq-mesh
python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
sudo systemctl stop mosquitto && mosquitto -c mosquitto.conf -d
export RESQ_KEY='<your secret>' RESQ_LAT=<building lat> RESQ_LON=<building lon>
python -m resq.gateway
```
Open `http://192.168.4.10:8000` on any phone; `http://192.168.4.10:8000/mini` on a small screen.

**City laptop:**
```bash
export RESQ_BROKER=192.168.4.10 RESQ_KEY='<same secret>'
python -m resq.city            # http://localhost:8100
```
Optional AI briefing: install Ollama, then `ollama pull llama3.2:1b` **the night before** (it needs internet once). If Ollama is off or slow (> 8 s), the console uses the rule template and labels it.
Offline map: `python tools/download_tiles.py --lat <venue lat> --lon <venue lon> --km 4` once, with internet.

## Environment variables

| Variable | Default | Meaning |
| --- | --- | --- |
| `RESQ_BROKER` / `RESQ_BROKER_PORT` | `127.0.0.1` / `1883` | MQTT broker |
| `RESQ_KEY` | `hackbites-dev-key-change-me` | shared HMAC key (**change it**) |
| `RESQ_BUILDING` | `b1` | building id |
| `RESQ_LAT` / `RESQ_LON` | `12.9230` / `77.5150` | registered building location (placeholder) |
| `RESQ_GATEWAY_PORT` / `RESQ_CITY_PORT` | `8000` / `8100` | web ports |
| `RESQ_OLLAMA_URL` / `RESQ_OLLAMA_MODEL` / `RESQ_OLLAMA_TIMEOUT` | `http://127.0.0.1:11434` / `llama3.2:1b` / `8` | local LLM |
| `RESQ_REPLAY_WINDOW` | `30` | seconds of silence after which an old packet copy counts as a replay |
| `RESQ_DATA_DIR` | `~/.resq` | SQLite logs |

## Honest limits (say these to judges)

- Hospital, blood-bank and responder data are a **simulated registry** (`resq/city/data/registry.json`). A real deployment would connect to hospital information systems and state blood-bank portals.
- A citywide link without internet needs long-range radio (LoRa gateways) or an SMS fallback; the demo uses a local network to stand in for it.
- MQ sensors measure **relative** change against a clean-air baseline, not calibrated ppm.
- ETA assumes a straight-line distance at 25 km/h city speed.

Open-source libraries used: FastAPI, Uvicorn, paho-mqtt, httpx, Chart.js (MIT), Leaflet (BSD-2), Mosquitto (EPL/EDL), OpenStreetMap tiles (ODbL; attribution shown on the map).
